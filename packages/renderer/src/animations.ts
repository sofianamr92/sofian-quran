import type { AnimName } from './types';

/** Intro progress for one element: eased over 1.2s after its delay. */
function intro(t: number, delay: number): { localT: number; ease: number } {
    const localT = Math.max(0, t - delay);
    const p = Math.min(1, localT / 1.2);
    return { localT, ease: 1 - Math.pow(1 - p, 3) };
}

/**
 * Draws one text with its entrance animation.
 * `drawFn` receives the text to draw, so typewriter can hand it a shorter string.
 */
export function drawAnimatedText(
    c: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    anim: AnimName,
    t: number,
    delay: number,
    drawFn: (text: string) => void,
    exitAt?: number,
): void {
    const { ease } = intro(t, delay);
    // Leaving the scene: fade and drift out over the last 0.7s.
    const exit = exitAt !== undefined && exitAt > 0 ? Math.min(1, Math.max(0, (t - exitAt) / 0.7)) : 0;
    c.save();
    let displayText = text;

    if (anim === 'fade') {
        c.globalAlpha *= ease;
    } else if (anim === 'slideUp') {
        c.globalAlpha *= ease;
        c.translate(0, (1 - ease) * 34);
    } else if (anim === 'slideDown') {
        c.globalAlpha *= ease;
        c.translate(0, -(1 - ease) * 34);
    } else if (anim === 'zoom') {
        c.globalAlpha *= ease;
        const s = 0.78 + 0.22 * ease;
        c.translate(x, y);
        c.scale(s, s);
        c.translate(-x, -y);
    } else if (anim === 'pulse') {
        const glow = 0.78 + 0.22 * Math.sin(t * 2.6);
        c.globalAlpha *= Math.min(1, ease) * glow;
        c.shadowColor = 'rgba(232, 197, 90, 0.65)';
        c.shadowBlur = 12 + 10 * Math.abs(Math.sin(t * 2.6));
    } else if (anim === 'typewriter') {
        const chars = Math.max(1, Math.ceil(text.length * ease));
        displayText = text.slice(0, chars);
    }

    if (exit > 0) {
        c.globalAlpha *= 1 - exit;
        c.translate(0, -exit * 22);
    }

    drawFn(displayText);
    c.restore();
}
