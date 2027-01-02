import type { BackgroundName, Palette, ThemeName } from './types';

/** Radial background stops, inner to outer. */
export function getThemeStops(name: ThemeName): [string, string, string] {
    if (name === 'royal') return ['#1A3A6E', '#0B1B3B', '#050C1F'];
    if (name === 'obsidian') return ['#2A251C', '#141210', '#080706'];
    if (name === 'amber') return ['#4A3413', '#2A1D0B', '#140E05'];
    if (name === 'wine') return ['#4A1526', '#260B14', '#120509'];
    if (name === 'mint') return ['#0F4A44', '#082A27', '#041312'];
    return ['#16493E', '#0A251F', '#05120F'];
}

/** The seven colours a reel uses, per theme. */
export function getThemePalette(name: ThemeName): Palette {
    const [bg] = getThemeStops(name);
    return {
        bg,
        surah: '#DFB74E',
        ayahs: '#F8E7AC',
        reciter: '#F6F1E6',
        tagline: '#F6E39F',
        progress: '#DFB74E',
        viz: '#F3D77D',
    };
}

export function resolvePalette(name: ThemeName, overrides?: Partial<Palette>): Palette {
    const base = getThemePalette(name);
    if (!overrides) return base;
    const out: Palette = { ...base };
    (Object.keys(base) as (keyof Palette)[]).forEach((k) => {
        const v = overrides[k];
        if (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)) out[k] = v;
    });
    return out;
}

/** Lighten (amount > 0) or darken (amount < 0) a #rrggbb colour. */
export function shade(hex: string, amount: number): string {
    const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
        const v = amount >= 0 ? c + (255 - c) * amount : c * (1 + amount);
        return Math.max(0, Math.min(255, Math.round(v)));
    });
    return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** #rrggbb plus alpha, as a canvas fill/stroke string. */
export function withAlpha(hex: string, alpha: number): string {
    const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Deterministic pseudo-random so a pattern looks the same every export. */
function rand(seed: number): number {
    const x = Math.sin(seed * 127.1) * 43758.5453;
    return x - Math.floor(x);
}

/**
 * The ornament behind the frame. Painted once into the cached background
 * layer, so eight patterns cost nothing per frame.
 */
export function drawBackgroundPattern(
    c: CanvasRenderingContext2D,
    pattern: BackgroundName,
    W: number,
    H: number,
    accent: string,
): void {
    if (pattern === 'none' || pattern === 'plain') return;
    c.save();
    c.strokeStyle = accent;
    c.fillStyle = accent;

    if (pattern === 'ornament') {
        c.globalAlpha = 0.16;
        c.lineWidth = 1.4;
        for (let k = 0; k < 3; k++) {
            c.beginPath();
            c.arc(W / 2, H * 0.18, W * (0.28 + k * 0.12), 0, Math.PI * 2);
            c.stroke();
        }
        for (let k = 0; k < 12; k++) {
            const a = (Math.PI * 2 * k) / 12;
            const x = W / 2 + Math.cos(a) * W * 0.46;
            const y = H * 0.18 + Math.sin(a) * W * 0.46;
            c.save();
            c.translate(x, y);
            c.rotate(a);
            c.strokeRect(-9, -9, 18, 18);
            c.restore();
        }
    } else if (pattern === 'stars') {
        for (let i = 0; i < 46; i++) {
            const x = rand(i + 1) * W;
            const y = rand(i + 51) * H;
            const r = 1 + rand(i + 101) * 2.6;
            c.globalAlpha = 0.12 + rand(i + 151) * 0.3;
            c.beginPath();
            c.arc(x, y, r, 0, Math.PI * 2);
            c.fill();
        }
    } else if (pattern === 'rays') {
        c.globalAlpha = 0.09;
        for (let k = 0; k < 16; k++) {
            const a0 = (Math.PI * 2 * k) / 16;
            c.beginPath();
            c.moveTo(W / 2, H * 0.1);
            c.lineTo(W / 2 + Math.cos(a0) * W * 1.6, H * 0.1 + Math.sin(a0) * W * 1.6);
            c.lineTo(W / 2 + Math.cos(a0 + 0.09) * W * 1.6, H * 0.1 + Math.sin(a0 + 0.09) * W * 1.6);
            c.closePath();
            c.fill();
        }
    } else if (pattern === 'rings') {
        c.globalAlpha = 0.12;
        c.lineWidth = 1.2;
        for (let k = 1; k <= 9; k++) {
            c.beginPath();
            c.arc(W / 2, H * 0.42, (W * 0.5 * k) / 9, 0, Math.PI * 2);
            c.stroke();
        }
    } else if (pattern === 'mesh') {
        c.globalAlpha = 0.1;
        c.lineWidth = 1;
        for (let x = -H; x < W + H; x += 44) {
            c.beginPath();
            c.moveTo(x, 0);
            c.lineTo(x + H, H);
            c.stroke();
            c.beginPath();
            c.moveTo(x, H);
            c.lineTo(x + H, 0);
            c.stroke();
        }
    } else if (pattern === 'sweep') {
        const band = c.createLinearGradient(0, 0, W, H);
        band.addColorStop(0, 'rgba(255,255,255,0)');
        band.addColorStop(0.45, accent);
        band.addColorStop(0.55, accent);
        band.addColorStop(1, 'rgba(255,255,255,0)');
        c.globalAlpha = 0.1;
        c.fillStyle = band;
        c.fillRect(0, 0, W, H);
    }
    c.restore();
}
