import { drawAnimatedText } from './animations';
import { advanceParticles } from './particles';
import { drawFramePath, drawRosette, roundRectPath } from './shapes';
import { drawBackgroundPattern, getThemeStops, resolvePalette, shade, withAlpha } from './themes';
import { fmtTime } from './time';
import type { BackgroundName, RenderState, SceneSpan, TitleFont, TransitionName } from './types';

const TITLE_FAMILY: Record<TitleFont, string> = {
    amiri: 'Amiri, serif',
    reem: '"Reem Kufi", sans-serif',
    naskh: '"Noto Naskh Arabic", serif',
};
import { drawVisualizer } from './visualizers';

/**
 * The gradient background is identical for every frame of a given theme, so it
 * is painted once into an offscreen layer and blitted afterwards. On a 720x1280
 * canvas that turns a full radial-gradient fill into one drawImage per frame.
 */
const backgroundLayers = new Map<string, HTMLCanvasElement>();

function backgroundLayer(
    W: number,
    H: number,
    theme: string,
    pattern: BackgroundName,
    stops: string[],
): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const key = `${W}x${H}:${theme}:${pattern}:${stops[0]}`;
    const cached = backgroundLayers.get(key);
    if (cached) return cached;
    const layer = document.createElement('canvas');
    layer.width = W;
    layer.height = H;
    const lc = layer.getContext('2d');
    if (!lc) return null;
    const grad = lc.createRadialGradient(W / 2, H * 0.2, 40, W / 2, H * 0.45, H * 0.85);
    grad.addColorStop(0, stops[0]);
    grad.addColorStop(0.55, stops[1]);
    grad.addColorStop(1, stops[2]);
    lc.fillStyle = grad;
    lc.fillRect(0, 0, W, H);
    drawBackgroundPattern(lc, pattern, W, H, '#E6C567');
    backgroundLayers.set(key, layer);
    return layer;
}

/** Gradients are fixed per (context, aspect, theme), so build each one once. */
const gradientCaches = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasGradient>>();

function cachedGradient(
    c: CanvasRenderingContext2D,
    key: string,
    make: (ctx: CanvasRenderingContext2D) => CanvasGradient,
): CanvasGradient {
    let cache = gradientCaches.get(c);
    if (!cache) {
        cache = new Map();
        gradientCaches.set(c, cache);
    }
    const hit = cache.get(key);
    if (hit) return hit;
    const grad = make(c);
    cache.set(key, grad);
    return grad;
}

/** Canvas re-parses the font shorthand on every assignment. */
const lastFont = new WeakMap<CanvasRenderingContext2D, string>();

function setFont(c: CanvasRenderingContext2D, font: string): void {
    if (lastFont.get(c) === font) return;
    c.font = font;
    lastFont.set(c, font);
}

/** Two reusable buffers so a transition does not allocate canvases per frame. */
const buffers = new Map<string, HTMLCanvasElement>();

function bufferFor(slot: 'a' | 'b', W: number, H: number): CanvasRenderingContext2D | null {
    if (typeof document === 'undefined') return null;
    const key = `${slot}:${W}x${H}`;
    let canvas = buffers.get(key);
    if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        buffers.set(key, canvas);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    return ctx;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** Draws one scene of the reel at its own local time. */
function paintScene(c: CanvasRenderingContext2D, s: RenderState, tGlobal: number, scene: SceneSpan): void {
    const L = s.layout;
    const W = L.width;
    const H = L.height;
    const pal = resolvePalette(s.theme, s.colors);
    const themeStops = getThemeStops(s.theme);
    const stops: [string, string, string] = s.colors?.bg
        ? [pal.bg, shade(pal.bg, -0.35), shade(pal.bg, -0.62)]
        : themeStops;
    const frac = Math.min(1, tGlobal / Math.max(0.001, s.duration));

    const sceneLen = Math.max(0.1, scene.end - scene.start);
    const t = Math.max(0, tGlobal - scene.start);
    const progress = clamp01(t / sceneLen);
    // Text leaves a moment before the scene does, so the cut lands on empty space.
    const exitAt = sceneLen > 1.8 ? sceneLen - 0.7 : undefined;

    // Background
    const layer = backgroundLayer(W, H, s.theme, s.background ?? 'ornament', stops);
    if (layer) {
        c.drawImage(layer, 0, 0);
    } else {
        const grad = c.createRadialGradient(W / 2, H * 0.2, 40, W / 2, H * 0.45, H * 0.85);
        grad.addColorStop(0, stops[0]);
        grad.addColorStop(0.55, stops[1]);
        grad.addColorStop(1, stops[2]);
        c.fillStyle = grad;
        c.fillRect(0, 0, W, H);
    }

    // Rotating islamic rosettes
    for (const rosette of L.rosettes) {
        drawRosette(c, rosette.x, rosette.y, rosette.r, tGlobal * 0.14 * rosette.dir, rosette.dir > 0 ? 0.28 : 0.24);
    }

    // Floating golden dust
    for (const p of s.particles) {
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fillStyle = `rgba(246, 217, 128, ${p.a})`;
        c.fill();
    }

    // Outer double gold frame
    c.strokeStyle = 'rgba(223, 183, 78, 0.5)';
    c.lineWidth = 2;
    const [outer1, outer2] = L.outer;
    roundRectPath(c, outer1.x, outer1.y, outer1.w, outer1.h, outer1.r, outer1.r, outer1.r, outer1.r);
    c.stroke();
    c.strokeStyle = 'rgba(223, 183, 78, 0.2)';
    c.lineWidth = 1.5;
    roundRectPath(c, outer2.x, outer2.y, outer2.w, outer2.h, outer2.r, outer2.r, outer2.r, outer2.r);
    c.stroke();

    // Tagline pill and brand line
    const { tagline, surah, ayahs, reciter } = s.texts;
    c.direction = 'rtl';
    c.textAlign = 'center';
    const tg = L.tagline;
    c.fillStyle = 'rgba(0,0,0,0.34)';
    roundRectPath(c, tg.cx - tg.w / 2, tg.y, tg.w, tg.h, tg.h / 2, tg.h / 2, tg.h / 2, tg.h / 2);
    c.fill();
    c.strokeStyle = 'rgba(223,183,78,0.5)';
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = pal.tagline;
    setFont(c, `bold ${tg.font}px Cairo, sans-serif`);
    c.fillText(tagline, tg.cx, tg.textY);

    c.fillStyle = 'rgba(216,199,148,0.85)';
    setFont(c, `600 ${L.brand.font}px Cairo, sans-serif`);
    c.fillText('سفيان قرآن', L.brand.cx, L.brand.y);

    // Portrait frame
    const isCircle = s.shape === 'circle';
    const fw = isCircle ? L.frame.circleSize : L.frame.w;
    const fh = isCircle ? L.frame.circleSize : L.frame.h;
    const fx = isCircle ? (W - fw) / 2 : L.frame.x;
    const fy = isCircle ? L.frame.circleY : L.frame.y;

    // Breathing halo
    c.save();
    const pulse = 1 + Math.sin(t * 1.1) * 0.025;
    c.translate(fx + fw / 2, fy + fh / 2);
    c.scale(pulse, pulse);
    c.strokeStyle = 'rgba(230,197,103,0.35)';
    c.lineWidth = 2.5;
    drawFramePath(c, s.shape, -fw / 2 - 14, -fh / 2 - 14, fw + 28, fh + 28);
    c.stroke();
    c.restore();

    // Solid gold border
    const frameGrad = cachedGradient(c, `frame:${L.aspect}`, (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 0, fh);
        g.addColorStop(0, '#FCE9A4');
        g.addColorStop(0.5, '#C99B2E');
        g.addColorStop(1, '#5E4713');
        return g;
    });
    c.save();
    c.translate(fx, fy);
    c.fillStyle = frameGrad;
    drawFramePath(c, s.shape, -5, -5, fw + 10, fh + 10);
    c.fill();
    c.restore();

    // Clipped photo, drifting slowly inward for a camera-move feel.
    c.save();
    drawFramePath(c, s.shape, fx, fy, fw, fh);
    c.clip();
    const photo = s.photo;
    if (photo && photo.complete && photo.naturalWidth > 0) {
        const adjust = s.photoAdjust ?? { x: 0, y: 0, scale: 1 };
        // Star, heart, leaf and diamond cut the corners off, so a cover fit
        // would slice the face. Those shapes contain the whole photo instead.
        const contain = s.shape === 'star' || s.shape === 'heart' || s.shape === 'leaf' || s.shape === 'diamond';
        const zoom = (contain ? 1 : 1.08 - 0.08 * progress) * Math.max(1, adjust.scale);
        const cx = fx + fw / 2;
        const cy = fy + fh / 2;
        c.translate(cx, cy);
        c.scale(zoom, zoom);
        c.translate(-cx, -cy);
        const ir = photo.naturalWidth / photo.naturalHeight;
        const fr = fw / fh;
        let dw = fw;
        let dh = fh;
        let dx = fx;
        let dy = fy;
        if (contain) {
            // Fit the whole picture inside the frame, letterboxed by the theme.
            if (ir > fr) {
                dw = fw;
                dh = fw / ir;
                dy = fy + (fh - dh) / 2;
            } else {
                dh = fh;
                dw = fh * ir;
                dx = fx + (fw - dw) / 2;
            }
        } else if (ir > fr) {
            dw = fh * ir;
            dx = fx - (dw - fw) / 2;
        } else {
            dh = fw / ir;
            dy = fy - (dh - fh) / 2;
        }
        // The frame crops; these offsets move the picture inside it.
        dx += adjust.x * fw;
        dy += adjust.y * fh;
        c.drawImage(photo, dx, dy, dw, dh);
    } else {
        c.fillStyle = '#071310';
        c.fillRect(fx, fy, fw, fh);
    }
    c.restore();

    // Divider
    c.fillStyle = 'rgba(230, 197, 103, 0.8)';
    c.fillRect(L.divider.cx - L.divider.w / 2, L.divider.y, L.divider.w, 3);

    // Surah title
    const su = L.surah;
    drawAnimatedText(
        c,
        surah,
        su.cx,
        su.y,
        s.anims.surah,
        t,
        0.1,
        (txt) => {
            const tGrad = cachedGradient(c, `surah:${L.aspect}:${pal.surah}`, (ctx) => {
                const g = ctx.createLinearGradient(su.cx - 160, su.gradTop, su.cx + 160, su.gradBottom);
                g.addColorStop(0, shade(pal.surah, 0.45));
                g.addColorStop(0.5, pal.surah);
                g.addColorStop(1, shade(pal.surah, -0.3));
                return g;
            });
            c.fillStyle = tGrad;
            setFont(c, `bold ${su.font}px ${TITLE_FAMILY[s.titleFont ?? 'amiri']}`);
            c.fillText(txt, su.cx, su.y);
        },
        exitAt,
    );

    // Ayah range pill — a scene may carry its own line.
    const ay = L.ayahs;
    const ayahLine = scene.ayah ?? ayahs;
    drawAnimatedText(
        c,
        ayahLine,
        ay.cx,
        ay.textY,
        s.anims.ayahs,
        t,
        0.35,
        (txt) => {
            c.fillStyle = withAlpha(pal.ayahs, 0.16);
            roundRectPath(c, ay.cx - ay.w / 2, ay.y, ay.w, ay.h, ay.h / 2, ay.h / 2, ay.h / 2, ay.h / 2);
            c.fill();
            c.strokeStyle = withAlpha(pal.ayahs, 0.55);
            c.lineWidth = 1.5;
            c.stroke();
            c.fillStyle = pal.ayahs;
            setFont(c, `bold ${ay.font}px Cairo, sans-serif`);
            c.fillText(txt, ay.cx, ay.textY);
        },
        exitAt,
    );

    // Reciter
    drawAnimatedText(
        c,
        reciter,
        L.reciter.cx,
        L.reciter.y,
        s.anims.reciter,
        t,
        0.55,
        (txt) => {
            c.fillStyle = pal.reciter;
            setFont(c, `bold ${L.reciter.font}px Cairo, sans-serif`);
            c.fillText(txt, L.reciter.cx, L.reciter.y);
        },
        exitAt,
    );

    // Audio visualizer
    drawVisualizer(c, s.viz, tGlobal, s.levels, L.tagline.cx, L.viz.centerY, L.viz.scale, pal.viz);

    // Progress bar and times
    if (s.showProgress) {
        const pw = L.progress.w;
        const px = L.tagline.cx - pw / 2;
        const py = L.progress.y;
        c.fillStyle = 'rgba(255,255,255,0.16)';
        roundRectPath(c, px, py, pw, 8, 4, 4, 4, 4);
        c.fill();
        c.fillStyle = pal.progress;
        roundRectPath(c, px + pw * (1 - frac), py, pw * frac, 8, 4, 4, 4, 4);
        c.fill();

        c.fillStyle = 'rgba(230,212,154,0.88)';
        setFont(c, `600 ${L.progress.font}px Cairo, sans-serif`);
        c.textAlign = 'left';
        c.fillText(fmtTime(s.duration), px, L.progress.textY);
        c.textAlign = 'right';
        c.fillText(fmtTime(tGlobal), px + pw, L.progress.textY);
    }
}

/** Composites two scenes into one frame with the chosen transition. */
function blendScenes(
    c: CanvasRenderingContext2D,
    s: RenderState,
    from: SceneSpan,
    to: SceneSpan,
    p: number,
    transition: TransitionName,
    tGlobal: number,
): void {
    const W = s.layout.width;
    const H = s.layout.height;
    const a = bufferFor('a', W, H);
    const b = bufferFor('b', W, H);
    if (!a || !b) {
        paintScene(c, s, tGlobal, p < 0.5 ? from : to);
        return;
    }
    paintScene(a, s, tGlobal, from);
    paintScene(b, s, tGlobal, to);

    c.save();
    if (transition === 'fade') {
        c.globalAlpha = 1;
        c.drawImage(a.canvas, 0, 0);
        c.globalAlpha = p;
        c.drawImage(b.canvas, 0, 0);
    } else if (transition === 'slideLeft') {
        c.drawImage(a.canvas, -W * p, 0);
        c.drawImage(b.canvas, W * (1 - p), 0);
    } else if (transition === 'slideUp') {
        c.drawImage(a.canvas, 0, -H * p);
        c.drawImage(b.canvas, 0, H * (1 - p));
    } else if (transition === 'zoom') {
        const zIn = 1 + 0.3 * p;
        c.globalAlpha = 1 - p;
        c.translate(W / 2, H / 2);
        c.scale(zIn, zIn);
        c.translate(-W / 2, -H / 2);
        c.drawImage(a.canvas, 0, 0);
        c.setTransform(1, 0, 0, 1, 0, 0);
        const zOut = 0.82 + 0.18 * p;
        c.globalAlpha = p;
        c.translate(W / 2, H / 2);
        c.scale(zOut, zOut);
        c.translate(-W / 2, -H / 2);
        c.drawImage(b.canvas, 0, 0);
    } else if (transition === 'wipe') {
        c.drawImage(a.canvas, 0, 0);
        c.beginPath();
        c.rect(W - W * p, 0, W * p, H);
        c.clip();
        c.drawImage(b.canvas, 0, 0);
    } else if (transition === 'iris') {
        c.drawImage(a.canvas, 0, 0);
        c.beginPath();
        c.arc(W / 2, H / 2, Math.hypot(W, H) * 0.55 * p, 0, Math.PI * 2);
        c.clip();
        c.drawImage(b.canvas, 0, 0);
    } else {
        c.drawImage(p < 0.5 ? a.canvas : b.canvas, 0, 0);
    }
    c.restore();
}

/**
 * Draws one frame of the reel at time `t` (seconds). The same function paints
 * the preview and the exported video, including scene transitions.
 */
export function renderFrame(c: CanvasRenderingContext2D, s: RenderState, t: number): void {
    const scenes: SceneSpan[] = s.scenes && s.scenes.length > 0 ? s.scenes : [{ start: 0, end: s.duration }];

    if (s.advanceParticles) advanceParticles(s.particles, s.layout.width, s.layout.height);

    const transition = s.transition && s.transition !== 'none' ? s.transition : null;
    const window = s.transitionDuration && s.transitionDuration > 0 ? s.transitionDuration : 0.6;

    let index = scenes.findIndex((scene) => t >= scene.start && t < scene.end);
    if (index < 0) index = scenes.length - 1;
    const scene = scenes[index];

    if (transition && scenes.length > 1) {
        if (index > 0 && t < scene.start + window / 2) {
            const p = clamp01((t - (scene.start - window / 2)) / window);
            blendScenes(c, s, scenes[index - 1], scene, p, transition, t);
            return;
        }
        if (index < scenes.length - 1 && t > scene.end - window / 2) {
            const p = clamp01((t - (scene.end - window / 2)) / window);
            blendScenes(c, s, scene, scenes[index + 1], p, transition, t);
            return;
        }
    }

    paintScene(c, s, t, scene);
}
