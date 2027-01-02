import type { AudioBufferSource as AudioBufferSourceInstance } from 'mediabunny';
import { renderFrame } from '@sofian/renderer';
import type { Layout, RenderState } from '@sofian/renderer';
import { avcCodecFor } from './exportSettings';

export class WebCodecsUnavailable extends Error {
    constructor(message = 'WebCodecs مش متاح في المتصفح ده') {
        super(message);
        this.name = 'WebCodecsUnavailable';
    }
}

/**
 * Browsers differ in what they can encode. H.264 is available nearly
 * everywhere; AAC is not (Chrome on Linux has no AAC encoder), so we fall back
 * to Opus inside the same MP4 instead of losing the audio track.
 */
async function pickAudioCodec(sampleRate: number, channels: number, bitrate = 160_000): Promise<'aac' | 'opus' | null> {
    const candidates: { codec: 'aac' | 'opus'; webcodecs: string }[] = [
        { codec: 'aac', webcodecs: 'mp4a.40.2' },
        { codec: 'opus', webcodecs: 'opus' },
    ];
    for (const candidate of candidates) {
        try {
            const support = await AudioEncoder.isConfigSupported({
                codec: candidate.webcodecs,
                sampleRate,
                numberOfChannels: channels,
                bitrate,
            });
            if (support.supported) return candidate.codec;
        } catch {
            // try the next one
        }
    }
    return null;
}

interface AvcConfig {
    hardwareAcceleration?: 'no-preference' | 'prefer-hardware' | 'prefer-software';
    latencyMode?: 'quality' | 'realtime';
}

/**
 * Hardware H.264 is several times faster than the software encoder, but plenty
 * of browsers (headless Chrome on Linux, some Android builds) have no hardware
 * encoder at all, so we probe from fastest to safest and use what works.
 */
async function pickAvcConfig(width: number, height: number, fps: number, bitrate: number): Promise<AvcConfig | null> {
    const candidates: AvcConfig[] = [
        { hardwareAcceleration: 'prefer-hardware', latencyMode: 'realtime' },
        { hardwareAcceleration: 'prefer-hardware' },
        { latencyMode: 'realtime' },
        {},
    ];
    for (const candidate of candidates) {
        try {
            const support = await VideoEncoder.isConfigSupported({
                codec: avcCodecFor(width, height, fps),
                width,
                height,
                bitrate,
                framerate: fps,
                ...candidate,
            });
            if (support.supported) return candidate;
        } catch {
            // try the next one
        }
    }
    return null;
}

/**
 * Renders the reciter into a buffer of exactly `duration` seconds, so the
 * audio track and the video track end on the same frame.
 */
export async function trimAudio(buffer: AudioBuffer, duration: number, offset = 0): Promise<AudioBuffer> {
    const length = Math.max(1, Math.round(duration * buffer.sampleRate));
    const ctx = new OfflineAudioContext(buffer.numberOfChannels, length, buffer.sampleRate);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0, Math.max(0, offset), duration);
    return ctx.startRendering();
}

export interface Mp4Job {
    layout: Layout;
    scene: RenderState;
    /** Decoded reciter track, or null for a silent video. */
    audio: AudioBuffer | null;
    fps: number;
    /** Seconds. Frames are generated up to here; audio is clipped to it. */
    duration: number;
    /** Seconds into the buffer where the voice starts. */
    audioOffset?: number;
    /** Where the file lands: size and bitrates picked by the export panel. */
    output?: { width: number; height: number; bitrate: number; audioBitrate: number };
    onProgress: (ratio: number) => void;
    isCancelled: () => boolean;
}

function bitrateFor(layout: Layout): number {
    // 5 Mbps is plenty for these two frame sizes and keeps the file small.
    return layout.width >= 1280 ? 6_000_000 : 5_000_000;
}

/**
 * Renders every frame off-screen and encodes it with WebCodecs through
 * mediabunny. Faster than real time, and the audio track is written from the
 * decoded buffer, so the two stay in sync frame by frame.
 */
export async function exportMp4(job: Mp4Job): Promise<Blob> {
    if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
        throw new WebCodecsUnavailable();
    }

    // mediabunny is only needed at export time; loading it lazily keeps the
    // first paint small for people who only watch.
    const { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality } = await import(
        'mediabunny'
    );

    const { layout, scene, audio, fps, duration } = job;

    const outWidth = job.output?.width ?? layout.width;
    const outHeight = job.output?.height ?? layout.height;
    const bitrate = job.output?.bitrate ?? bitrateFor(layout);
    const audioBitrate = job.output?.audioBitrate ?? 160_000;

    const avcConfig = await pickAvcConfig(outWidth, outHeight, fps, bitrate);
    if (!avcConfig) {
        throw new WebCodecsUnavailable(
            `المتصفح ده مش بيعرف يكوّد ${outWidth}×${outHeight} بـ ${fps} إطار. جرّب دقة أقل.`,
        );
    }

    let audioCodec: 'aac' | 'opus' | null = null;
    if (audio) {
        audioCodec = await pickAudioCodec(audio.sampleRate, audio.numberOfChannels, audioBitrate);
        if (!audioCodec) throw new WebCodecsUnavailable('المتصفح ده مش بيعرف يكوّد صوت');
    }
    const canvas = document.createElement('canvas');
    canvas.width = outWidth;
    canvas.height = outHeight;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('تعذّر إنشاء كانفس للتصدير');
    // The layout is drawn in its own 720/1280 coordinates and scaled up, so
    // 1080p and 4K come out sharp instead of upscaled pixels.
    const scale = outWidth / layout.width;
    ctx.scale(scale, scale);

    const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() });

    const videoSource = new CanvasSource(canvas, {
        codec: 'avc',
        quality: new Quality({ bitrate }),
        // mediabunny picks its own H.264 level; this forces one that can carry
        // the chosen resolution and frame rate.
        onEncoderConfig: (config) => {
            config.codec = avcCodecFor(outWidth, outHeight, fps);
            config.bitrate = bitrate;
            config.framerate = fps;
            // Without this the encoder undershoots on flat frames and the three
            // quality tiers all end up the same size.
            config.bitrateMode = 'constant';
        },
        ...avcConfig,
    });
    output.addVideoTrack(videoSource, { frameRate: fps });

    let audioSource: AudioBufferSourceInstance | null = null;
    if (audio && audioCodec) {
        audioSource = new AudioBufferSource({ codec: audioCodec, quality: new Quality({ bitrate: audioBitrate }) });
        output.addAudioTrack(audioSource);
    }

    const marks: Record<string, number> = {};
    const t0 = performance.now();
    await output.start();
    marks.start = performance.now() - t0;

    if (audio && audioSource) {
        const offset = Math.max(0, job.audioOffset ?? 0);
        const trimmed = await trimAudio(audio, duration, offset);
        await audioSource.add(trimmed);
        audioSource.close();
    }

    const frameDuration = 1 / fps;
    const totalFrames = Math.max(1, Math.round(duration * fps));

    // Render and encode overlap: the canvas is captured the moment add() is
    // called, so we can keep a few frames in the encoder's queue instead of
    // waiting for each one to finish.
    const loopStart = performance.now();
    let renderMs = 0;
    const inFlight: Promise<void>[] = [];
    const MAX_IN_FLIGHT = 16;

    for (let i = 0; i < totalFrames; i++) {
        if (job.isCancelled()) break;
        const t = i * frameDuration;
        const renderStart = performance.now();
        renderFrame(ctx, scene, t);
        renderMs += performance.now() - renderStart;
        inFlight.push(videoSource.add(t, frameDuration));
        if (inFlight.length >= MAX_IN_FLIGHT) {
            await Promise.all(inFlight.splice(0, inFlight.length));
        }
        if (i % 3 === 0 || i === totalFrames - 1) job.onProgress((i + 1) / totalFrames);
    }

    if (inFlight.length > 0) await Promise.all(inFlight);

    marks.loop = performance.now() - loopStart;
    marks.render = renderMs;
    marks.encode = marks.loop - renderMs;

    const closeStart = performance.now();
    videoSource.close();
    await output.finalize();

    marks.finalize = performance.now() - closeStart;
    if (typeof window !== 'undefined') {
        (window as unknown as { __exportTimings?: Record<string, number> }).__exportTimings = marks;
    }
    const buffer = output.target.buffer;
    if (!buffer) throw new Error('التصدير خلّص من غير بيانات');
    return new Blob([buffer], { type: 'video/mp4' });
}
