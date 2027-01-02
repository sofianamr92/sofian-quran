import type { ShapeName } from './types';

export function roundRectPath(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    tl: number,
    tr: number,
    br: number,
    bl: number,
): void {
    c.beginPath();
    c.moveTo(x + tl, y);
    c.lineTo(x + w - tr, y);
    c.quadraticCurveTo(x + w, y, x + w, y + tr);
    c.lineTo(x + w, y + h - br);
    c.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    c.lineTo(x + bl, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - bl);
    c.lineTo(x, y + tl);
    c.quadraticCurveTo(x, y, x + tl, y);
    c.closePath();
}

/** The portrait frame outline for each of the five shapes. */
export function drawFramePath(
    c: CanvasRenderingContext2D,
    shape: ShapeName,
    x: number,
    y: number,
    w: number,
    h: number,
): void {
    const cx = x + w / 2;
    const cy = y + h / 2;
    if (shape === 'circle') {
        c.beginPath();
        c.arc(cx, cy, Math.min(w, h) / 2, 0, Math.PI * 2);
        c.closePath();
    } else if (shape === 'rounded') {
        roundRectPath(c, x, y, w, h, 64, 64, 64, 64);
    } else if (shape === 'rect') {
        roundRectPath(c, x, y, w, h, 14, 14, 14, 14);
    } else if (shape === 'octagon') {
        const cut = Math.min(w, h) * 0.24;
        c.beginPath();
        c.moveTo(x + cut, y);
        c.lineTo(x + w - cut, y);
        c.lineTo(x + w, y + cut);
        c.lineTo(x + w, y + h - cut);
        c.lineTo(x + w - cut, y + h);
        c.lineTo(x + cut, y + h);
        c.lineTo(x, y + h - cut);
        c.lineTo(x, y + cut);
        c.closePath();
    } else if (shape === 'diamond') {
        c.beginPath();
        c.moveTo(cx, y);
        c.lineTo(x + w, cy);
        c.lineTo(cx, y + h);
        c.lineTo(x, cy);
        c.closePath();
    } else if (shape === 'star') {
        const points = 8;
        const outerR = Math.min(w, h) / 2;
        const innerR = outerR * 0.72;
        c.beginPath();
        for (let i = 0; i < points * 2; i++) {
            const r = i % 2 === 0 ? outerR : innerR;
            const a = (Math.PI * i) / points - Math.PI / 2;
            const px = cx + Math.cos(a) * r;
            const py = cy + Math.sin(a) * r;
            if (i === 0) c.moveTo(px, py);
            else c.lineTo(px, py);
        }
        c.closePath();
    } else if (shape === 'heart') {
        c.beginPath();
        c.moveTo(cx, y + h * 0.94);
        c.bezierCurveTo(x - w * 0.12, y + h * 0.58, x + w * 0.06, y - h * 0.02, cx, y + h * 0.24);
        c.bezierCurveTo(x + w * 0.94, y - h * 0.02, x + w * 1.12, y + h * 0.58, cx, y + h * 0.94);
        c.closePath();
    } else if (shape === 'archPointed') {
        c.beginPath();
        c.moveTo(x, y + h);
        c.lineTo(x, y + h * 0.34);
        c.quadraticCurveTo(x, y, cx, y - h * 0.02);
        c.quadraticCurveTo(x + w, y, x + w, y + h * 0.34);
        c.lineTo(x + w, y + h);
        c.closePath();
    } else if (shape === 'shield') {
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + w, y);
        c.lineTo(x + w, y + h * 0.58);
        c.quadraticCurveTo(x + w, y + h, cx, y + h);
        c.quadraticCurveTo(x, y + h, x, y + h * 0.58);
        c.closePath();
    } else if (shape === 'oval') {
        c.beginPath();
        c.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
        c.closePath();
    } else if (shape === 'leaf') {
        c.beginPath();
        c.moveTo(cx, y);
        c.quadraticCurveTo(x + w, y + h * 0.18, cx, y + h);
        c.quadraticCurveTo(x, y + h * 0.18, cx, y);
        c.closePath();
    } else {
        // Islamic arch
        roundRectPath(c, x, y, w, h, w / 2, w / 2, 38, 38);
    }
}

/** Two concentric circles crossed by four rotated squares, rotating slowly. */
export function drawRosette(
    c: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    angle: number,
    alpha: number,
): void {
    c.save();
    c.translate(cx, cy);
    c.rotate(angle);
    c.strokeStyle = `rgba(230, 197, 103, ${alpha})`;
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    c.stroke();
    for (let k = 0; k < 4; k++) {
        c.save();
        c.rotate((Math.PI / 4) * k);
        const s = r * 0.92;
        c.strokeRect(-s / 2, -s / 2, s, s);
        c.restore();
    }
    c.restore();
}
