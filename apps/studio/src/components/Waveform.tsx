import { useEffect, useRef } from 'react';
import type { AudioAnalysis } from '../lib/audioAnalysis';

interface Props {
    analysis: AudioAnalysis;
    trimSilence: boolean;
}

/** Draws the recitation's peaks and shades the part that gets cut. */
export function Waveform({ analysis, trimSilence }: Props) {
    const ref = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
        const canvas = ref.current;
        if (!canvas) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const width = canvas.clientWidth || 320;
        const height = 56;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, width, height);

        const total = Math.max(0.001, analysis.duration);
        const startX = (analysis.speechStart / total) * width;
        const endX = (analysis.speechEnd / total) * width;

        // Cut regions, drawn first so the bars sit on top.
        if (trimSilence) {
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.fillRect(0, 0, startX, height);
            ctx.fillRect(endX, 0, width - endX, height);
        }

        const bars = analysis.peaks.length;
        const step = width / bars;
        for (let i = 0; i < bars; i++) {
            const x = i * step;
            const inside = !trimSilence || (x >= startX && x <= endX);
            const peak = analysis.peaks[i];
            const h = Math.max(2, peak * (height - 6));
            ctx.fillStyle = inside ? 'rgba(232,197,90,0.92)' : 'rgba(232,197,90,0.3)';
            ctx.fillRect(x, (height - h) / 2, Math.max(1.2, step - 0.8), h);
        }

        if (trimSilence) {
            ctx.strokeStyle = 'rgba(243,215,125,0.85)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(startX, 0);
            ctx.lineTo(startX, height);
            ctx.moveTo(endX, 0);
            ctx.lineTo(endX, height);
            ctx.stroke();
        }
    }, [analysis, trimSilence]);

    return <canvas ref={ref} className="h-14 w-full rounded-lg bg-[#0B1B17]" aria-label="شكل موجة التلاوة" />;
}
