/**
 * Reads the recitation itself: how long it is, where the voice actually starts
 * and ends, how much of it is silence, and a peak envelope for the waveform.
 * Everything runs on the decoded buffer in the browser — no server, no cost.
 */
export interface AudioAnalysis {
    /** Full file length in seconds. */
    duration: number;
    /** First moment the voice is audible. */
    speechStart: number;
    /** Last moment the voice is audible. */
    speechEnd: number;
    /** speechEnd - speechStart, the useful length. */
    trimmedDuration: number;
    /** Peak amplitude per bucket, 0..1, for drawing the waveform. */
    peaks: number[];
    /** How many buckets cover the file (peaks.length / bucketsPerSecond). */
    bucketsPerSecond: number;
    /** Share of the file that is silence, 0..1. */
    silenceRatio: number;
    /** Average length of an internal pause in seconds. */
    averagePause: number;
    /** Rough words-per-minute feel: louder/faster pacing shows as a bigger number. */
    pace: 'هادئ' | 'متوسط' | 'سريع';
    /** The recitation cut into scenes at its longest pauses, in absolute seconds. */
    segments: { start: number; end: number }[];
}

const BUCKETS_PER_SECOND = 40;
/** Anything quieter than this share of the loudest moment counts as silence. */
const SILENCE_RATIO = 0.045;
const MIN_PAUSE = 0.28;

export async function analyzeAudio(buffer: AudioBuffer): Promise<AudioAnalysis> {
    const duration = buffer.duration;
    const channels = Math.min(2, buffer.numberOfChannels);
    const length = buffer.length;

    // Peak per bucket across channels: one pass, cheap enough for a 10 minute file.
    const bucketSize = Math.max(1, Math.floor(buffer.sampleRate / BUCKETS_PER_SECOND));
    const bucketCount = Math.max(1, Math.ceil(length / bucketSize));
    const peaks = new Float32Array(bucketCount);

    for (let ch = 0; ch < channels; ch++) {
        const data = buffer.getChannelData(ch);
        for (let b = 0; b < bucketCount; b++) {
            const start = b * bucketSize;
            const end = Math.min(length, start + bucketSize);
            let peak = 0;
            for (let i = start; i < end; i++) {
                const v = data[i] < 0 ? -data[i] : data[i];
                if (v > peak) peak = v;
            }
            if (peak > peaks[b]) peaks[b] = peak;
        }
    }

    let loudest = 0;
    for (let b = 0; b < bucketCount; b++) if (peaks[b] > loudest) loudest = peaks[b];
    const threshold = Math.max(0.004, loudest * SILENCE_RATIO);

    let first = -1;
    let last = -1;
    for (let b = 0; b < bucketCount; b++) {
        if (peaks[b] >= threshold) {
            if (first < 0) first = b;
            last = b;
        }
    }

    const speechStart = first < 0 ? 0 : Math.max(0, first / BUCKETS_PER_SECOND - 0.12);
    const speechEnd = last < 0 ? duration : Math.min(duration, (last + 1) / BUCKETS_PER_SECOND + 0.12);
    const trimmedDuration = Math.max(0.5, speechEnd - speechStart);

    // Internal pauses: silent runs inside the speech window that are long enough to notice.
    let silentBuckets = 0;
    let pauses = 0;
    let run = 0;
    const minPauseBuckets = MIN_PAUSE * BUCKETS_PER_SECOND;
    for (let b = first < 0 ? 0 : first; b <= (last < 0 ? bucketCount - 1 : last); b++) {
        if (peaks[b] < threshold) {
            silentBuckets++;
            run++;
        } else {
            if (run >= minPauseBuckets) pauses++;
            run = 0;
        }
    }
    // Long pauses become scene cuts: the reciter breathes between ayahs there.
    const silentRuns: { start: number; end: number }[] = [];
    let runStart = -1;
    for (let b = first < 0 ? 0 : first; b <= (last < 0 ? bucketCount - 1 : last); b++) {
        if (peaks[b] < threshold) {
            if (runStart < 0) runStart = b;
        } else if (runStart >= 0) {
            silentRuns.push({ start: runStart, end: b });
            runStart = -1;
        }
    }
    const maxScenes = 8;
    const cuts = silentRuns
        .filter((run) => (run.end - run.start) / BUCKETS_PER_SECOND >= 0.5)
        .sort((a, b) => b.end - b.start - (a.end - a.start))
        .slice(0, maxScenes - 1)
        .map((run) => ((run.start + run.end) / 2) / BUCKETS_PER_SECOND)
        .sort((a, b) => a - b);

    const bounds = [speechStart, ...cuts, speechEnd];
    const segments: { start: number; end: number }[] = [];
    for (let i = 0; i < bounds.length - 1; i++) {
        const from = bounds[i];
        const to = bounds[i + 1];
        if (to - from >= 0.6) segments.push({ start: from, end: to });
    }

    const speechBuckets = Math.max(1, (last - first + 1) || bucketCount);
    const silenceRatio = silentBuckets / speechBuckets;
    const averagePause = pauses > 0 ? (silentBuckets / BUCKETS_PER_SECOND) / pauses : 0;

    const pace: AudioAnalysis['pace'] = silenceRatio > 0.42 ? 'هادئ' : silenceRatio > 0.24 ? 'متوسط' : 'سريع';

    // Downsample to a fixed number of drawing buckets so the UI stays light.
    const drawBuckets = 320;
    const out: number[] = [];
    for (let i = 0; i < drawBuckets; i++) {
        const from = Math.floor((i / drawBuckets) * bucketCount);
        const to = Math.max(from + 1, Math.floor(((i + 1) / drawBuckets) * bucketCount));
        let peak = 0;
        for (let b = from; b < to && b < bucketCount; b++) if (peaks[b] > peak) peak = peaks[b];
        out.push(loudest > 0 ? peak / loudest : 0);
    }

    return {
        duration,
        speechStart,
        speechEnd,
        trimmedDuration,
        peaks: out,
        bucketsPerSecond: BUCKETS_PER_SECOND,
        silenceRatio,
        averagePause,
        pace,
        segments: segments.length > 0 ? segments : [{ start: speechStart, end: speechEnd }],
    };
}
