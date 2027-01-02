import { useEffect, useRef } from 'react';
import { drawBackgroundPattern, drawFramePath, getThemeStops } from '@sofian/renderer';
import type { BackgroundName, ShapeName, ThemeName, TitleFont } from '@sofian/renderer';

const FAMILY: Record<TitleFont, string> = {
    amiri: 'Amiri, serif',
    reem: '"Reem Kufi", sans-serif',
    naskh: '"Noto Naskh Arabic", serif',
};

function useCanvas(draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, deps: unknown[], w = 46, h = 54) {
    const ref = useRef<HTMLCanvasElement | null>(null);
    useEffect(() => {
        const canvas = ref.current;
        if (!canvas) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        const c = canvas.getContext('2d');
        if (!c) return;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, w, h);
        draw(c, w, h);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
    return ref;
}

function paintBackdrop(c: CanvasRenderingContext2D, w: number, h: number, theme: ThemeName) {
    const stops = getThemeStops(theme);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, stops[0]);
    g.addColorStop(1, stops[2]);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
}

/** A miniature of the photo frame in the chosen shape. */
export function ShapeThumb({ shape, theme }: { shape: ShapeName; theme: ThemeName }) {
    const ref = useCanvas(
        (c, w, h) => {
            paintBackdrop(c, w, h, theme);
            c.beginPath();
            drawFramePath(c, shape, 7, 7, w - 14, h - 14);
            c.fillStyle = 'rgba(223,183,78,0.28)';
            c.fill();
            c.strokeStyle = '#DFB74E';
            c.lineWidth = 1.6;
            c.stroke();
        },
        [shape, theme],
    );
    return <canvas ref={ref} style={{ width: 46, height: 54 }} className="rounded-md" aria-hidden />;
}

/** A miniature of the ornament behind the frame. */
export function BackgroundThumb({ background, theme }: { background: BackgroundName; theme: ThemeName }) {
    const ref = useCanvas(
        (c, w, h) => {
            paintBackdrop(c, w, h, theme);
            drawBackgroundPattern(c, background, w, h, '#E6C567');
        },
        [background, theme],
    );
    return <canvas ref={ref} style={{ width: 46, height: 54 }} className="rounded-md" aria-hidden />;
}

/** The surah title's first word in the chosen typeface. */
export function FontThumb({ font }: { font: TitleFont }) {
    const ref = useCanvas(
        (c, w, h) => {
            c.fillStyle = '#0B1B17';
            c.fillRect(0, 0, w, h);
            c.fillStyle = '#F3D77D';
            c.font = `bold 17px ${FAMILY[font]}`;
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.fillText('سورة', w / 2, h / 2);
        },
        [font],
    );
    return <canvas ref={ref} style={{ width: 46, height: 54 }} className="rounded-md" aria-hidden />;
}
