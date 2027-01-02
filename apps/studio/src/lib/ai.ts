/**
 * Reads the recitation and suggests the surah name and ayah range.
 *
 * Two routes, tried in this order:
 *  1. A free Cloudflare Worker that holds the Gemini key server-side and returns
 *     Google's own response with CORS. No key in the bundle, nothing to type.
 *  2. A manual Gemini key the user pastes, kept in this browser only
 *     (localStorage) — never bundled, never committed. Used when the Worker is
 *     down or has no key configured.
 */
const KEY_STORAGE = 'sq.geminiKey';
const WORKER_URL = 'https://sofian-quran-ai.sofianamr92.workers.dev';
// Google retires model names; these are the ones live in Jan 2027, newest usable first.
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash', 'gemini-flash-latest'];

export interface AiReading {
    surah: string;
    ayahs: string;
    reciter: string;
    confidence: 'high' | 'medium' | 'low';
}

export function loadKey(): string {
    try {
        return localStorage.getItem(KEY_STORAGE) ?? '';
    } catch {
        return '';
    }
}

export function saveKey(key: string): void {
    try {
        if (key) localStorage.setItem(KEY_STORAGE, key);
        else localStorage.removeItem(KEY_STORAGE);
    } catch {
        // private mode: the key simply will not persist
    }
}

/** 16 kHz mono WAV, so a 20 second clip stays small enough to send inline. */
export function toWavBase64(buffer: AudioBuffer, seconds = 45, offset = 0): { base64: string; mime: string } {
    const rate = 16000;
    const start = Math.round(offset * buffer.sampleRate);
    const available = Math.max(0, buffer.length - start);
    // How many 16 kHz samples we can actually fill: the cap is on OUTPUT samples,
    // not on source samples (mixing the two turned 20s into 7s on 44.1 kHz audio).
    const outCount = Math.min(Math.round(seconds * rate), Math.floor(available / (buffer.sampleRate / rate)));
    const samples = Math.max(1, outCount);
    const data = new Int16Array(samples);
    const channel = buffer.getChannelData(0);
    const ratio = buffer.sampleRate / rate;
    for (let i = 0; i < samples; i++) {
        const source = start + Math.round(i * ratio);
        const value = channel[source] ?? 0;
        data[i] = Math.max(-1, Math.min(1, value)) * 32767;
    }

    const header = new ArrayBuffer(44);
    const view = new DataView(header);
    const write = (offset: number, text: string) => {
        for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
    };
    write(0, 'RIFF');
    view.setUint32(4, 36 + data.byteLength, true);
    write(8, 'WAVE');
    write(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, rate, true);
    view.setUint32(28, rate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    write(36, 'data');
    view.setUint32(40, data.byteLength, true);

    const bytes = new Uint8Array(44 + data.byteLength);
    bytes.set(new Uint8Array(header), 0);
    bytes.set(new Uint8Array(data.buffer), 44);

    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return { base64: btoa(binary), mime: 'audio/wav' };
}

const PROMPT = `هذا مقطع من تلاوة قرآنية. حدّد اسم السورة ورقم الآيات إن أمكن، واسم القارئ إن كان واضحًا.
أجب بصيغة JSON فقط بهذا الشكل بدون أي نص إضافي:
{"surah":"سورة ...","ayahs":"الآيات 1 – 7","reciter":"القارئ ...","confidence":"high|medium|low"}
لو مش متأكد من حاجة سيبها فاضية وخفّض confidence.`;

function geminiBody(audio: { base64: string; mime: string }) {
    return {
        contents: [
            {
                parts: [{ text: PROMPT }, { inline_data: { mime_type: audio.mime, data: audio.base64 } }],
            },
        ],
        generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
    };
}

function parseReading(text: string): AiReading {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('الرد مش مفهوم، جرّب تاني');
    const parsed = JSON.parse(match[0]) as Partial<AiReading>;
    return {
        surah: parsed.surah ?? '',
        ayahs: parsed.ayahs ?? '',
        reciter: parsed.reciter ?? '',
        confidence: parsed.confidence === 'high' || parsed.confidence === 'low' ? parsed.confidence : 'medium',
    };
}

/** One call to Google's generateContent shape, at the Worker or at Google itself. */
async function callModels(key: string | null, audio: { base64: string; mime: string }): Promise<AiReading> {
    let lastError = 'تعذّر الاتصال بالخدمة';
    for (const model of MODELS) {
        const url = key
            ? `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`
            : `${WORKER_URL}/v1beta/models/${model}:generateContent`;
        let response: Response;
        try {
            response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(geminiBody(audio)),
            });
        } catch {
            lastError = 'تعذّر الاتصال بالخدمة';
            continue;
        }
        const raw = await response.text();
        if (!response.ok) {
            // The Worker reports its own failures as JSON, sometimes with a 404:
            // "no key configured", "bad path". Those are not model problems.
            let workerError = '';
            try {
                workerError = (JSON.parse(raw) as { error?: string }).error ?? '';
            } catch {
                workerError = '';
            }
            if (workerError) {
                throw new Error(
                    workerError === 'no key configured'
                        ? 'خدمة القراءة مش مظبوطة لسه (مفيش مفتاح متسجّل عندها)'
                        : `خدمة القراءة مش جاهزة (${workerError})`,
                );
            }
            if (response.status === 404) {
                lastError = 'الموديل مش متاح';
                continue;
            }
            if (key && (response.status === 400 || response.status === 403)) {
                throw new Error('المفتاح مرفوض أو مش مفعّل عليه Gemini API');
            }
            lastError = `خطأ من الخدمة (${response.status})`;
            continue;
        }
        let payload: { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        try {
            payload = JSON.parse(raw);
        } catch {
            throw new Error('رد غير متوقع من الخدمة');
        }
        const text = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        return parseReading(text);
    }
    throw new Error(lastError);
}

/**
 * Reads the clip: Worker first, then the user's own key if the Worker is not
 * usable. The message says which route failed so the UI can point at the key box.
 */
export async function readRecitation(key: string, audio: { base64: string; mime: string }): Promise<AiReading> {
    let workerError = '';
    try {
        return await callModels(null, audio);
    } catch (error) {
        workerError = error instanceof Error ? error.message : 'الخدمة مش متاحة';
    }

    const trimmed = key.trim();
    if (!trimmed) {
        throw new Error(`${workerError} — تقدر تحط مفتاح Gemini بتاعك تحت وتجرّب تاني`);
    }
    return callModels(trimmed, audio);
}

/** Kept for older callers: a key is optional now that the Worker can answer. */
export async function readWithGemini(key: string, audio: { base64: string; mime: string }): Promise<AiReading> {
    return readRecitation(key, audio);
}
