import { useCallback, useRef, useState } from 'react';
import { fmtTime, getLayout } from '@sofian/renderer';
import type { Layout, RenderState } from '@sofian/renderer';
import { saveBlob } from '../lib/media';
import { WebCodecsUnavailable, exportMp4 } from '../lib/exportVideo';
import { audioBitrateFor, dimensionsFor, videoBitrateFor } from '../lib/exportSettings';
import type { ExportSettings } from '../lib/exportSettings';

type Ref<T> = { current: T | null };

export type ExportStatus = 'idle' | 'rendering' | 'recording' | 'done' | 'error';

export interface ExportOptions {
    canvasRef: Ref<HTMLCanvasElement>;
    audioRef: Ref<HTMLAudioElement>;
    layout: Layout;
    scene: () => RenderState;
    audioBuffer: () => AudioBuffer | null;
    /** Where the recitation's voice starts inside the buffer, in seconds. */
    audioOffset: () => number;
    /** Resolution, frame rate and quality picked in the export panel. */
    settings: () => ExportSettings;
    duration: number;
    hasAudio: boolean;
    /** Shared with the preview loop so the two never draw at once. */
    exportingRef: Ref<boolean>;
    ensureAudio: () => AudioContext | null;
    audioTracks: () => MediaStreamTrack[];
}

export interface ExportController {
    status: ExportStatus;
    progress: number;
    elapsed: number;
    note: string;
    mode: 'mp4' | 'recorder' | null;
    start: () => void;
    /** Exports the same reel at every aspect in one go. */
    startBatch: () => void;
    cancel: () => void;
}

const FALLBACK_FPS = 30;

/**
 * Two paths, in order:
 *  1. WebCodecs + mediabunny → real MP4 (H.264 + AAC), rendered faster than real time.
 *  2. MediaRecorder → webm, recorded in real time, only when WebCodecs is missing.
 */
export function useExport(options: ExportOptions): ExportController {
    const [status, setStatus] = useState<ExportStatus>('idle');
    const [progress, setProgress] = useState(0);
    const [elapsed, setElapsed] = useState(0);
    const [note, setNote] = useState('');
    const [mode, setMode] = useState<'mp4' | 'recorder' | null>(null);

    const recorderRef = useRef<MediaRecorder | null>(null);
    const cancelledRef = useRef(false);
    const optionsRef = useRef(options);
    optionsRef.current = options;

    const finish = useCallback(() => {
        optionsRef.current.exportingRef.current = false;
        setProgress(0);
        setElapsed(0);
        setStatus('idle');
    }, []);

    const cancel = useCallback(() => {
        cancelledRef.current = true;
        const recorder = recorderRef.current;
        if (recorder && recorder.state === 'recording') recorder.stop();
        optionsRef.current.exportingRef.current = false;
        optionsRef.current.audioRef.current?.pause();
        setStatus('idle');
        setProgress(0);
        setElapsed(0);
        setNote('تم إلغاء التصدير.');
    }, []);

    /** Fallback: record the live canvas in real time. */
    const recordWithMediaRecorder = useCallback((reason: string) => {
        const { canvasRef, audioRef, duration, hasAudio } = optionsRef.current;
        const canvas = canvasRef.current;
        if (!canvas || typeof MediaRecorder === 'undefined') {
            setStatus('error');
            setNote(`${reason}، والمتصفح ده مش بيدعم التسجيل المباشر كمان. جرّب Chrome أو Edge.`);
            return;
        }

        const videoStream = canvas.captureStream(FALLBACK_FPS);
        const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
        if (hasAudio) {
            try {
                optionsRef.current.ensureAudio();
                tracks.push(...optionsRef.current.audioTracks());
            } catch {
                // Silent file; the note says so.
            }
        }

        const stream = new MediaStream(tracks);
        let mimeType = '';
        if (MediaRecorder.isTypeSupported('video/mp4')) mimeType = 'video/mp4';
        else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')) mimeType = 'video/webm;codecs=vp9,opus';
        else if (MediaRecorder.isTypeSupported('video/webm')) mimeType = 'video/webm';

        let recorder: MediaRecorder;
        try {
            recorder = mimeType
                ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 })
                : new MediaRecorder(stream);
        } catch {
            setStatus('error');
            setNote('تعذّر بدء التسجيل في المتصفح ده. جرّب Chrome.');
            return;
        }

        recorderRef.current = recorder;
        cancelledRef.current = false;
        optionsRef.current.exportingRef.current = true;
        setMode('recorder');
        setStatus('recording');
        setNote(`${reason}. بنسجّل من الكانفس بالوقت الحقيقي، فالملف هيكون webm.`);

        const chunks: Blob[] = [];
        recorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) chunks.push(event.data);
        };
        recorder.onstop = () => {
            optionsRef.current.exportingRef.current = false;
            audioRef.current?.pause();
            setProgress(0);
            setElapsed(0);
            setStatus('idle');
            if (cancelledRef.current || chunks.length === 0) return;
            const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
            saveBlob(new Blob(chunks, { type: mimeType || 'video/webm' }), `sofian-quran-reel-${duration}s.${ext}`);
            setStatus('done');
            setNote(`تم تنزيل الفيديو (${fmtTime(duration)}) بصيغة ${ext.toUpperCase()}.`);
        };

        const el = audioRef.current;
        if (hasAudio && el) {
            el.currentTime = 0;
            void el.play().catch(() => undefined);
        }

        recorder.start();
        const startMs = performance.now();
        const totalMs = duration * 1000;
        const step = (now: number) => {
            if (cancelledRef.current) return;
            const elapsedMs = now - startMs;
            setElapsed(Math.min(duration, elapsedMs / 1000));
            setProgress(Math.min(100, Math.round((elapsedMs / totalMs) * 100)));
            if (elapsedMs < totalMs) requestAnimationFrame(step);
            else if (recorder.state === 'recording') recorder.stop();
        };
        requestAnimationFrame(step);
    }, []);

    const start = useCallback(() => {
        const { layout, duration, scene, audioBuffer, audioOffset, settings } = optionsRef.current;
        const chosen = settings();
        const { width, height } = dimensionsFor(layout.aspect, chosen.resolution);
        const fps = chosen.fps;
        const bitrate = videoBitrateFor(width, height, fps, chosen.quality);
        cancelledRef.current = false;
        optionsRef.current.exportingRef.current = true;
        optionsRef.current.audioRef.current?.pause();
        setMode('mp4');
        setStatus('rendering');
        setProgress(0);
        setElapsed(0);
        const startedAt = performance.now();
        setNote(
            `بيرندر ${Math.round(duration * fps)} إطار بـ ${width}×${height} على ${fps} إطار/ث وبيكودها MP4…`,
        );

        void exportMp4({
            layout,
            scene: scene(),
            audio: audioBuffer(),
            audioOffset: audioOffset(),
            fps,
            output: { width, height, bitrate, audioBitrate: audioBitrateFor(chosen.quality) },
            duration,
            onProgress: (ratio) => {
                setProgress(Math.round(ratio * 100));
                setElapsed(ratio * duration);
            },
            isCancelled: () => cancelledRef.current,
        })
            .then((blob) => {
                if (cancelledRef.current) return;
                saveBlob(blob, `sofian-quran-reel-${duration}s.mp4`);
                setStatus('done');
                const seconds = (performance.now() - startedAt) / 1000;
                setNote(
                    `تم تنزيل MP4 (${fmtTime(duration)}) بحجم ${(blob.size / 1024 / 1024).toFixed(1)} ميجا في ${seconds.toFixed(1)} ثانية، جاهز للنشر.`,
                );
                finish();
            })
            .catch((error: unknown) => {
                if (cancelledRef.current) return;
                const reason =
                    error instanceof WebCodecsUnavailable
                        ? 'المتصفح ده مش بيدعم WebCodecs'
                        : 'الترميز بـ MP4 فشل في المتصفح ده';
                recordWithMediaRecorder(reason);
            });
    }, [finish, recordWithMediaRecorder]);

    /** One file per aspect: 9:16 and 16:9 back to back. */
    const startBatch = useCallback(() => {
        const { duration, scene, audioBuffer, audioOffset, settings } = optionsRef.current;
        const chosen = settings();
        cancelledRef.current = false;
        optionsRef.current.exportingRef.current = true;
        optionsRef.current.audioRef.current?.pause();
        setMode('mp4');
        setStatus('rendering');
        setProgress(0);
        setElapsed(0);
        const batchStartedAt = performance.now();

        const aspects: { aspect: 'portrait' | 'landscape' | 'square'; label: string }[] = [
            { aspect: 'portrait', label: '9:16' },
            { aspect: 'landscape', label: '16:9' },
            { aspect: 'square', label: '1:1' },
        ];

        void (async () => {
            for (let index = 0; index < aspects.length; index++) {
                const { aspect, label } = aspects[index];
                const layout = getLayout(aspect);
                const { width, height } = dimensionsFor(aspect, chosen.resolution);
                const fps = chosen.fps;
                const bitrate = videoBitrateFor(width, height, fps, chosen.quality);
                setNote(`بصدّر ${label} (${index + 1}/${aspects.length}) — ${width}×${height}…`);
                try {
                    const blob = await exportMp4({
                        layout,
                        scene: { ...scene(), layout },
                        audio: audioBuffer(),
                        audioOffset: audioOffset(),
                        fps,
                        duration,
                        output: { width, height, bitrate, audioBitrate: audioBitrateFor(chosen.quality) },
                        onProgress: (ratio) =>
                            setProgress(Math.round(((index + ratio) / aspects.length) * 100)),
                        isCancelled: () => cancelledRef.current,
                    });
                    if (cancelledRef.current) break;
                    saveBlob(blob, `sofian-quran-${aspect}-${duration}s.mp4`);
                } catch {
                    setNote(`تعذّر تصدير ${label}. جرّب تصدير كل مقاس لوحده.`);
                    break;
                }
            }
            optionsRef.current.exportingRef.current = false;
            setProgress(0);
            setElapsed(0);
            setStatus(cancelledRef.current ? 'idle' : 'done');
            if (!cancelledRef.current) {
                const seconds = (performance.now() - batchStartedAt) / 1000;
                setNote(`تم تنزيل التلات ملفات (9:16 و16:9 و1:1) في ${seconds.toFixed(1)} ثانية.`);
            }
        })();
    }, []);

    return { status, progress, elapsed, note, mode, start, startBatch, cancel };
}
