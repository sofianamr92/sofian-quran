/** Everything the frame renderer needs to draw one frame. No DOM lookups. */
export type ThemeName = 'emerald' | 'royal' | 'obsidian' | 'amber' | 'wine' | 'mint';
export type ShapeName =
    | 'arch'
    | 'circle'
    | 'rounded'
    | 'rect'
    | 'octagon'
    | 'diamond'
    | 'star'
    | 'heart'
    | 'archPointed'
    | 'shield'
    | 'oval'
    | 'leaf';
/** Where the photo sits inside the frame: pan in frame widths, plus zoom. */
export interface PhotoAdjust {
    x: number;
    y: number;
    scale: number;
}

/** The typeface used for the surah title. */
export type TitleFont = 'amiri' | 'reem' | 'naskh';
/** The ornament drawn behind the frame. */
export type BackgroundName = 'plain' | 'ornament' | 'stars' | 'rays' | 'rings' | 'mesh' | 'sweep' | 'none';
export type AnimName = 'fade' | 'slideUp' | 'slideDown' | 'zoom' | 'pulse' | 'typewriter' | 'none';
export type VizStyle = 'bars' | 'mirror' | 'wave' | 'dots' | 'none';
/** How one scene hands over to the next. */
export type TransitionName = 'none' | 'fade' | 'slideLeft' | 'slideUp' | 'zoom' | 'wipe' | 'iris';

/** One stretch of the reel between two transitions, in seconds. */
export interface SceneSpan {
    start: number;
    end: number;
    /** Text for this scene only; falls back to the global ayah line. */
    ayah?: string;
}
/** Portrait 9:16, landscape 16:9, square 1:1. Each has its own composition. */
export type Aspect = 'portrait' | 'landscape' | 'square';

export interface SceneTexts {
    tagline: string;
    surah: string;
    ayahs: string;
    reciter: string;
}

export interface SceneAnims {
    surah: AnimName;
    ayahs: AnimName;
    reciter: AnimName;
}

export interface Particle {
    x: number;
    y: number;
    r: number;
    vy: number;
    vx: number;
    a: number;
}

export interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
    r: number;
}

/** All the coordinates of one composition. See layouts.ts for the two we ship. */
export interface Layout {
    aspect: Aspect;
    width: number;
    height: number;
    outer: Rect[];
    rosettes: { x: number; y: number; r: number; dir: number }[];
    tagline: { cx: number; y: number; w: number; h: number; font: number; textY: number };
    brand: { cx: number; y: number; font: number };
    frame: { x: number; y: number; w: number; h: number; circleY: number; circleSize: number };
    divider: { cx: number; y: number; w: number };
    surah: { cx: number; y: number; font: number; gradTop: number; gradBottom: number };
    ayahs: { cx: number; y: number; w: number; h: number; font: number; textY: number };
    reciter: { cx: number; y: number; font: number };
    viz: { centerY: number; scale: number };
    progress: { y: number; w: number; textY: number; font: number };
}

/** Free colour overrides for the pieces a user can recolour. */
export interface Palette {
    bg: string;
    surah: string;
    ayahs: string;
    reciter: string;
    tagline: string;
    progress: string;
    viz: string;
}

export interface RenderState {
    layout: Layout;
    theme: ThemeName;
    shape: ShapeName;
    texts: SceneTexts;
    anims: SceneAnims;
    viz: VizStyle;
    /** Seconds. The progress bar and the loop wrap on this value. */
    duration: number;
    /** The portrait, already decoded. Null draws an empty frame. */
    photo: HTMLImageElement | null;
    /** 0..1 levels from the live analyser, or null for a synthetic wave. */
    levels: number[] | null;
    particles: Particle[];
    /** False freezes the floating dust (paused preview). */
    advanceParticles: boolean;
    /** Scene boundaries. Omitted or empty means one scene for the whole reel. */
    background?: BackgroundName;
    titleFont?: TitleFont;
    photoAdjust?: PhotoAdjust;
    scenes?: SceneSpan[];
    transition?: TransitionName;
    /** Colour overrides; anything omitted falls back to the theme. */
    colors?: Partial<Palette>;
    /** Seconds a transition takes. Default 0.6. */
    transitionDuration?: number;
    showProgress: boolean;
}
