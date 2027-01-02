import type { Aspect, Layout } from './types';

/**
 * Every coordinate the frame renderer needs, for each shape of frame.
 * Landscape is a re-composition (photo left, text column right), never a crop.
 */
export const LAYOUTS: Record<Aspect, Layout> = {
    portrait: {
        aspect: 'portrait',
        width: 720,
        height: 1280,
        outer: [
            { x: 26, y: 26, w: 668, h: 1228, r: 30 },
            { x: 38, y: 38, w: 644, h: 1204, r: 24 },
        ],
        rosettes: [
            { x: 360, y: 10, r: 240, dir: 1 },
            { x: 360, y: 1270, r: 280, dir: -1 },
        ],
        tagline: { cx: 360, y: 84, w: 350, h: 46, font: 21, textY: 115 },
        brand: { cx: 360, y: 165, font: 20 },
        frame: { x: 180, y: 215, w: 360, h: 440, circleY: 245, circleSize: 380 },
        divider: { cx: 360, y: 718, w: 180 },
        surah: { cx: 360, y: 815, font: 80, gradTop: 745, gradBottom: 835 },
        ayahs: { cx: 360, y: 858, w: 270, h: 50, font: 24, textY: 892 },
        reciter: { cx: 360, y: 965, font: 30 },
        viz: { centerY: 1042, scale: 1 },
        progress: { y: 1112, w: 420, textY: 1144, font: 18 },
    },
    landscape: {
        aspect: 'landscape',
        width: 1280,
        height: 720,
        outer: [
            { x: 22, y: 22, w: 1236, h: 676, r: 26 },
            { x: 32, y: 32, w: 1216, h: 656, r: 20 },
        ],
        rosettes: [
            { x: 640, y: -40, r: 320, dir: 1 },
            { x: 640, y: 760, r: 360, dir: -1 },
        ],
        tagline: { cx: 900, y: 60, w: 380, h: 50, font: 22, textY: 94 },
        brand: { cx: 900, y: 148, font: 20 },
        frame: { x: 110, y: 120, w: 400, h: 470, circleY: 150, circleSize: 400 },
        divider: { cx: 900, y: 214, w: 180 },
        surah: { cx: 900, y: 312, font: 96, gradTop: 232, gradBottom: 330 },
        ayahs: { cx: 900, y: 344, w: 290, h: 52, font: 24, textY: 380 },
        reciter: { cx: 900, y: 448, font: 32 },
        viz: { centerY: 512, scale: 1 },
        progress: { y: 604, w: 420, textY: 638, font: 18 },
    },
    square: {
        aspect: 'square',
        width: 900,
        height: 900,
        outer: [
            { x: 22, y: 22, w: 856, h: 856, r: 28 },
            { x: 34, y: 34, w: 832, h: 832, r: 22 },
        ],
        rosettes: [
            { x: 450, y: 0, r: 250, dir: 1 },
            { x: 450, y: 900, r: 270, dir: -1 },
        ],
        tagline: { cx: 450, y: 58, w: 360, h: 44, font: 21, textY: 88 },
        brand: { cx: 450, y: 132, font: 19 },
        frame: { x: 300, y: 160, w: 300, h: 340, circleY: 180, circleSize: 320 },
        divider: { cx: 450, y: 540, w: 170 },
        surah: { cx: 450, y: 640, font: 70, gradTop: 570, gradBottom: 650 },
        ayahs: { cx: 450, y: 672, w: 260, h: 48, font: 23, textY: 705 },
        reciter: { cx: 450, y: 772, font: 28 },
        viz: { centerY: 820, scale: 0.9 },
        progress: { y: 872, w: 400, textY: 898, font: 17 },
    },
};

export function getLayout(aspect: Aspect): Layout {
    return LAYOUTS[aspect];
}
