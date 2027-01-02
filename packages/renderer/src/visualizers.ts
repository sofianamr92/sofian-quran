import { roundRectPath } from './shapes';
import type { VizStyle } from './types';

/** Live analyser levels when audio is playing, otherwise a smooth synthetic wave. */
export function getLevels(count: number, t: number, levels: number[] | null): number[] {
    const out: number[] = [];
    if (levels && levels.length > 0) {
        for (let i = 0; i < count; i++) {
            const idx = Math.floor((i / count) * (levels.length * 0.7));
            out.push(Math.max(0.08, levels[idx] ?? 0));
        }
        return out;
    }
    for (let i = 0; i < count; i++) {
        out.push(0.25 + Math.abs(Math.sin(t * 3.8 + i * 0.65)) * 0.65);
    }
    return out;
}

export function drawVisualizer(
    c: CanvasRenderingContext2D,
    style: VizStyle,
    t: number,
    levels: number[] | null,
    cx: number,
    centerY: number,
    scale: number,
    color = '#F3D77D',
): void {
    if (style === 'none') return;

    if (style === 'bars') {
        const count = 13;
        const gap = 14 * scale;
        const lv = getLevels(count, t, levels);
        const startX = cx - ((count - 1) * gap) / 2;
        for (let i = 0; i < count; i++) {
            const bh = (10 + lv[i] * 48) * scale;
            c.fillStyle = color;
            roundRectPath(c, startX + i * gap - 3 * scale, centerY + 24 * scale - bh, 6 * scale, bh, 3, 3, 3, 3);
            c.fill();
        }
    } else if (style === 'mirror') {
        const count = 15;
        const gap = 14 * scale;
        const lv = getLevels(count, t, levels);
        const startX = cx - ((count - 1) * gap) / 2;
        for (let i = 0; i < count; i++) {
            const bh = (8 + lv[i] * 46) * scale;
            c.fillStyle = color;
            roundRectPath(c, startX + i * gap - 3 * scale, centerY - bh / 2, 6 * scale, bh, 3, 3, 3, 3);
            c.fill();
        }
    } else if (style === 'wave') {
        const pts = 32;
        const lv = getLevels(pts, t, levels);
        const width = 420 * scale;
        const startX = cx - width / 2;
        c.beginPath();
        for (let i = 0; i < pts; i++) {
            const px = startX + (i / (pts - 1)) * width;
            const py = centerY + Math.sin(t * 4 + i * 0.55) * (8 + lv[i] * 26) * scale;
            if (i === 0) c.moveTo(px, py);
            else c.lineTo(px, py);
        }
        c.strokeStyle = color;
        c.lineWidth = 3.5 * scale;
        c.lineCap = 'round';
        c.stroke();
    } else if (style === 'dots') {
        const count = 13;
        const gap = 22 * scale;
        const lv = getLevels(count, t, levels);
        const startX = cx - ((count - 1) * gap) / 2;
        for (let i = 0; i < count; i++) {
            const py = centerY + (14 - lv[i] * 30) * scale;
            const r = (3.5 + lv[i] * 5) * scale;
            c.beginPath();
            c.arc(startX + i * gap, py, r, 0, Math.PI * 2);
            c.globalAlpha = 0.5 + lv[i] * 0.5;
            c.fillStyle = color;
            c.fill();
        }
    }
}
