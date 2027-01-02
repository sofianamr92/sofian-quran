import { useCallback, useMemo, useRef } from 'react';

type Ref<T> = { current: T | null };

export interface AudioGraph {
    /** Creates the graph on first use and resumes a suspended context. */
    ensure: () => AudioContext | null;
    /** 0..1 levels for `count` bars, or null before the graph exists. */
    getLevels: (count: number) => number[] | null;
    /** Tracks the video recorder can mux with the canvas stream. */
    audioTracks: () => MediaStreamTrack[];
    pause: () => void;
}

/**
 * One AudioContext per studio session: the reciter element feeds an analyser
 * (for the visualizer) and a MediaStream destination (for the export).
 */
export function useAudioGraph(audioRef: Ref<HTMLAudioElement>): AudioGraph {
    const ctxRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const destRef = useRef<MediaStreamAudioDestinationNode | null>(null);
    const dataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

    const ensure = useCallback((): AudioContext | null => {
        const el = audioRef.current;
        if (!el) return ctxRef.current;

        if (!ctxRef.current) {
            const Ctor =
                window.AudioContext ??
                (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (!Ctor) return null;

            const ctx = new Ctor();
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 64;
            const dest = ctx.createMediaStreamDestination();
            const source = ctx.createMediaElementSource(el);
            source.connect(analyser);
            analyser.connect(ctx.destination);
            analyser.connect(dest);

            ctxRef.current = ctx;
            analyserRef.current = analyser;
            destRef.current = dest;
            dataRef.current = new Uint8Array(analyser.frequencyBinCount);
        }

        if (ctxRef.current.state === 'suspended') void ctxRef.current.resume();
        return ctxRef.current;
    }, [audioRef]);

    const getLevels = useCallback((count: number): number[] | null => {
        const analyser = analyserRef.current;
        const data = dataRef.current;
        if (!analyser || !data) return null;
        analyser.getByteFrequencyData(data);
        const out: number[] = [];
        for (let i = 0; i < count; i++) {
            const idx = Math.floor((i / count) * (data.length * 0.7));
            out.push((data[idx] ?? 0) / 255);
        }
        return out;
    }, []);

    const audioTracks = useCallback((): MediaStreamTrack[] => {
        const dest = destRef.current;
        return dest ? dest.stream.getAudioTracks() : [];
    }, []);

    const pause = useCallback(() => {
        audioRef.current?.pause();
    }, [audioRef]);

    return useMemo(() => ({ ensure, getLevels, audioTracks, pause }), [ensure, getLevels, audioTracks, pause]);
}
