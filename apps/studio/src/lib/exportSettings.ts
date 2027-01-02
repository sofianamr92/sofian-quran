import type { Aspect } from '@sofian/renderer';

/** The three knobs the export panel exposes, CapCut style. */
export type Resolution = '720' | '1080' | '2160';
export type FrameRate = 24 | 30 | 60;
export type QualityTier = 'low' | 'medium' | 'high';

export interface ExportSettings {
    resolution: Resolution;
    fps: FrameRate;
    quality: QualityTier;
}

export const DEFAULT_EXPORT: ExportSettings = { resolution: '1080', fps: 30, quality: 'high' };

export const RESOLUTIONS: { value: Resolution; label: string; note: string }[] = [
    { value: '720', label: '720p', note: 'أصغر وأسرع' },
    { value: '1080', label: '1080p', note: 'الأنسب للنشر' },
    { value: '2160', label: '4K', note: 'أعلى جودة' },
];

export const FRAME_RATES: { value: FrameRate; label: string }[] = [
    { value: 24, label: '24' },
    { value: 30, label: '30' },
    { value: 60, label: '60' },
];

export const QUALITIES: { value: QualityTier; label: string; note: string }[] = [
    { value: 'low', label: 'منخفض', note: 'أصغر حجم' },
    { value: 'medium', label: 'وسط', note: 'متوازن' },
    { value: 'high', label: 'عالي', note: 'أعلى جودة' },
];

/**
 * Bits per pixel per frame for each tier, calibrated against real exports of
 * this renderer (flat gradients and text compress far better than footage, so
 * the textbook H.264 range overshoots by 2-3x).
 */
const BITS_PER_PIXEL: Record<QualityTier, number> = { low: 0.055, medium: 0.07, high: 0.085 };
const AUDIO_BITRATE: Record<QualityTier, number> = { low: 96_000, medium: 144_000, high: 192_000 };

export function dimensionsFor(aspect: Aspect, resolution: Resolution): { width: number; height: number } {
    const short = Number(resolution);
    if (aspect === 'landscape') return { width: Math.round((short * 16) / 9), height: short };
    if (aspect === 'square') return { width: short, height: short };
    return { width: short, height: Math.round((short * 16) / 9) };
}

export function videoBitrateFor(width: number, height: number, fps: number, quality: QualityTier): number {
    // 60 fps adds smoothness but not detail, so it costs less per pixel.
    const rateFactor = fps >= 60 ? 0.6 : fps === 24 ? 0.85 : 1;
    const bits = width * height * fps * BITS_PER_PIXEL[quality] * rateFactor;
    return Math.round(bits / 1000) * 1000;
}

export function audioBitrateFor(quality: QualityTier): number {
    return AUDIO_BITRATE[quality];
}

/** Rough file size in bytes: both tracks at their target bitrate for `seconds`. */
export function estimateBytes(settings: ExportSettings, aspect: Aspect, seconds: number): number {
    const { width, height } = dimensionsFor(aspect, settings.resolution);
    const video = videoBitrateFor(width, height, settings.fps, settings.quality);
    const audio = audioBitrateFor(settings.quality);
    return Math.round(((video + audio) * seconds) / 8);
}

/** H.264 level that can actually carry this frame size and rate. */
export function avcCodecFor(width: number, height: number, fps: number): string {
    const pixels = width * height;
    if (pixels > 1920 * 1080) return 'avc1.640033'; // level 5.1
    if (pixels > 1280 * 720 || fps > 30) return 'avc1.64002a'; // level 4.2
    return 'avc1.64001f'; // level 3.1
}

export interface Capability {
    resolution: Resolution;
    fps: FrameRate;
    supported: boolean;
}

/**
 * Asks the browser's own encoder what it can do, so the panel can grey out a
 * combination instead of failing in the middle of an export.
 */
export async function probeCapabilities(aspect: Aspect): Promise<Capability[]> {
    const out: Capability[] = [];
    if (typeof VideoEncoder === 'undefined') {
        for (const resolution of RESOLUTIONS) {
            for (const rate of FRAME_RATES) out.push({ resolution: resolution.value, fps: rate.value, supported: false });
        }
        return out;
    }
    for (const resolution of RESOLUTIONS) {
        const { width, height } = dimensionsFor(aspect, resolution.value);
        for (const rate of FRAME_RATES) {
            const codec = avcCodecFor(width, height, rate.value);
            let supported = false;
            try {
                const result = await VideoEncoder.isConfigSupported({
                    codec,
                    width,
                    height,
                    framerate: rate.value,
                    bitrate: videoBitrateFor(width, height, rate.value, 'medium'),
                });
                supported = Boolean(result.supported);
            } catch {
                supported = false;
            }
            out.push({ resolution: resolution.value, fps: rate.value, supported });
        }
    }
    return out;
}

export function isSupported(capabilities: Capability[], resolution: Resolution, fps: FrameRate): boolean {
    const found = capabilities.find((c) => c.resolution === resolution && c.fps === fps);
    return found ? found.supported : true;
}

/** The best combination this device can actually encode. */
export function bestSupported(capabilities: Capability[], settings: ExportSettings): ExportSettings {
    if (isSupported(capabilities, settings.resolution, settings.fps)) return settings;
    const sameRes = FRAME_RATES.find((r) => isSupported(capabilities, settings.resolution, r.value));
    if (sameRes) return { ...settings, fps: sameRes.value };
    const any = capabilities.find((c) => c.supported);
    if (any) return { ...settings, resolution: any.resolution, fps: any.fps };
    return settings;
}
