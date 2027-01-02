import type {
    AnimName,
    Aspect,
    Palette,
    PhotoAdjust,
    SceneAnims,
    SceneTexts,
    ShapeName,
    ThemeName,
    VizStyle,
} from '@sofian/renderer';

export const PROJECT_VERSION = 1;
export const PROJECT_EXTENSION = 'quran.json';

export interface ProjectSettings {
    name: string;
    aspect: Aspect;
    theme: ThemeName;
    shape: ShapeName;
    viz: VizStyle;
    duration: number;
    texts: SceneTexts;
    anims: SceneAnims;
    photoAdjust: PhotoAdjust;
    /** Colour overrides for the seven recolourable pieces. */
    colors?: Partial<Palette>;
}

export interface ProjectMedia {
    photoDataUrl: string | null;
    audioDataUrl: string | null;
    audioName: string | null;
}

export interface ProjectData {
    version: number;
    savedAt: string;
    settings: ProjectSettings;
    media: ProjectMedia;
}

export const DEFAULT_PHOTO_ADJUST: PhotoAdjust = { x: 0, y: 0, scale: 1 };

export const DEFAULT_SETTINGS: ProjectSettings = {
    name: 'ريل جديد',
    aspect: 'portrait',
    theme: 'emerald',
    shape: 'arch',
    viz: 'bars',
    duration: 30,
    texts: {
        tagline: 'تلاوة خاشعة تريح قلبك',
        surah: 'سورة الرحمن',
        ayahs: 'الآيات 1 – 13',
        reciter: 'القارئ سفيان عمرو',
    },
    anims: { surah: 'slideUp', ayahs: 'fade', reciter: 'zoom' },
    photoAdjust: { x: 0, y: 0, scale: 1 },
    colors: {},
};

const ANIMS: AnimName[] = ['fade', 'slideUp', 'slideDown', 'zoom', 'pulse', 'typewriter', 'none'];

function pickNumber(value: unknown, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function pickEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
    return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function pickText(value: unknown, fallback: string): string {
    return typeof value === 'string' && value.trim() ? value : fallback;
}

function pickDuration(value: unknown, fallback: number): number {
    const seconds = Number(value);
    if (!Number.isFinite(seconds)) return fallback;
    return Math.min(300, Math.max(1, Math.round(seconds)));
}

/**
 * Reads a project file defensively: a half-written or hand-edited file must
 * never crash the studio, so every field falls back to its default.
 */
const PALETTE_KEYS = ['bg', 'surah', 'ayahs', 'reciter', 'tagline', 'progress', 'viz'] as const;

/** Keeps only the colour overrides that are real #rrggbb strings. */
export function parseColors(raw: unknown): Partial<Palette> {
    if (!raw || typeof raw !== 'object') return {};
    const out: Record<string, string> = {};
    const src = raw as Record<string, unknown>;
    PALETTE_KEYS.forEach((k) => {
        const v = src[k];
        if (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)) out[k] = v;
    });
    return out as Partial<Palette>;
}

export function parseProject(raw: unknown): ProjectData {
    const fallback = DEFAULT_SETTINGS;
    if (!isRecord(raw)) return { version: PROJECT_VERSION, savedAt: new Date().toISOString(), settings: fallback, media: emptyMedia() };

    const settingsRaw = isRecord(raw.settings) ? raw.settings : {};
    const textsRaw = isRecord(settingsRaw.texts) ? settingsRaw.texts : {};
    const animsRaw = isRecord(settingsRaw.anims) ? settingsRaw.anims : {};
    const adjustRaw = isRecord(settingsRaw.photoAdjust) ? settingsRaw.photoAdjust : {};
    const mediaRaw = isRecord(raw.media) ? raw.media : {};

    return {
        version: PROJECT_VERSION,
        savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : new Date().toISOString(),
        settings: {
            name: pickText(settingsRaw.name, fallback.name),
            aspect: pickEnum(settingsRaw.aspect, ['portrait', 'landscape'] as const, fallback.aspect),
            theme: pickEnum(settingsRaw.theme, ['emerald', 'royal', 'obsidian'] as const, fallback.theme),
            shape: pickEnum(settingsRaw.shape, ['arch', 'circle', 'rounded', 'rect', 'octagon'] as const, fallback.shape),
            viz: pickEnum(settingsRaw.viz, ['bars', 'mirror', 'wave', 'dots', 'none'] as const, fallback.viz),
            duration: pickDuration(settingsRaw.duration, fallback.duration),
            texts: {
                tagline: pickText(textsRaw.tagline, fallback.texts.tagline),
                surah: pickText(textsRaw.surah, fallback.texts.surah),
                ayahs: pickText(textsRaw.ayahs, fallback.texts.ayahs),
                reciter: pickText(textsRaw.reciter, fallback.texts.reciter),
            },
            anims: {
                surah: pickEnum(animsRaw.surah, ANIMS, fallback.anims.surah),
                ayahs: pickEnum(animsRaw.ayahs, ANIMS, fallback.anims.ayahs),
                reciter: pickEnum(animsRaw.reciter, ANIMS, fallback.anims.reciter),
            },
            photoAdjust: {
                x: pickNumber(adjustRaw.x, fallback.photoAdjust.x),
                y: pickNumber(adjustRaw.y, fallback.photoAdjust.y),
                scale: Math.min(2.5, Math.max(1, pickNumber(adjustRaw.scale, fallback.photoAdjust.scale))),
            },
            colors: parseColors(settingsRaw.colors),
        },
        media: {
            photoDataUrl: typeof mediaRaw.photoDataUrl === 'string' ? mediaRaw.photoDataUrl : null,
            audioDataUrl: typeof mediaRaw.audioDataUrl === 'string' ? mediaRaw.audioDataUrl : null,
            audioName: typeof mediaRaw.audioName === 'string' ? mediaRaw.audioName : null,
        },
    };
}

export function emptyMedia(): ProjectMedia {
    return { photoDataUrl: null, audioDataUrl: null, audioName: null };
}

export function toProjectFile(data: ProjectData): Blob {
    return new Blob([JSON.stringify(data)], { type: 'application/json' });
}

export function projectFileName(name: string): string {
    const safe = name.trim().replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60) || 'ريل';
    return `${safe}.${PROJECT_EXTENSION}`;
}

export async function dataUrlToFile(dataUrl: string, filename: string, type: string): Promise<File> {
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    return new File([blob], filename, { type: blob.type || type });
}
