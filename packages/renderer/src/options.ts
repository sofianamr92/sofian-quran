import type {
    AnimName,
    BackgroundName,
    ShapeName,
    ThemeName,
    TitleFont,
    TransitionName,
    VizStyle,
} from './types';

export interface Option<T extends string> {
    value: T;
    label: string;
}

export const THEMES: { value: ThemeName; label: string; swatch: string }[] = [
    { value: 'emerald', label: 'زمردي', swatch: '#16493E' },
    { value: 'royal', label: 'ملكي', swatch: '#1A3A6E' },
    { value: 'obsidian', label: 'أوبسيديان', swatch: '#2A251C' },
    { value: 'amber', label: 'عنبري', swatch: '#4A3413' },
    { value: 'wine', label: 'نبيتي', swatch: '#4A1526' },
    { value: 'mint', label: 'نعناعي', swatch: '#0F4A44' },
];

export const SHAPES: Option<ShapeName>[] = [
    { value: 'arch', label: 'قوس' },
    { value: 'archPointed', label: 'قوس مدبب' },
    { value: 'circle', label: 'دائرة' },
    { value: 'oval', label: 'بيضاوي' },
    { value: 'rounded', label: 'زوايا ناعمة' },
    { value: 'rect', label: 'مستطيل' },
    { value: 'octagon', label: 'مثمّن' },
    { value: 'diamond', label: 'معيّن' },
    { value: 'star', label: 'نجمة' },
    { value: 'heart', label: 'قلب' },
    { value: 'shield', label: 'درع' },
    { value: 'leaf', label: 'ورقة' },
];

export const TITLE_FONTS: { value: TitleFont; label: string }[] = [
    { value: 'amiri', label: 'أميري' },
    { value: 'reem', label: 'ريم كوفي' },
    { value: 'naskh', label: 'نسخ' },
];

export const BACKGROUNDS: Option<BackgroundName>[] = [
    { value: 'plain', label: 'هادي' },
    { value: 'ornament', label: 'زخرفة' },
    { value: 'stars', label: 'نجوم' },
    { value: 'rays', label: 'أشعة' },
    { value: 'rings', label: 'حلقات' },
    { value: 'mesh', label: 'شبكة' },
    { value: 'sweep', label: 'شريط ضوء' },
    { value: 'none', label: 'بدون' },
];

export const ANIMS: Option<AnimName>[] = [
    { value: 'fade', label: 'ظهور ناعم (Fade)' },
    { value: 'slideUp', label: 'صعود هادئ (Slide Up)' },
    { value: 'slideDown', label: 'نزول ناعم (Slide Down)' },
    { value: 'zoom', label: 'تكبير ناعم (Zoom In)' },
    { value: 'pulse', label: 'نبض ذهبي (Pulse)' },
    { value: 'typewriter', label: 'آلة كاتبة (Typewriter)' },
    { value: 'none', label: 'بدون حركة' },
];

export const VIZ: Option<VizStyle>[] = [
    { value: 'bars', label: 'أعمدة ذهبية' },
    { value: 'mirror', label: 'متناظر من الوسط' },
    { value: 'wave', label: 'موجة ناعمة' },
    { value: 'dots', label: 'نقاط مضيئة' },
    { value: 'none', label: 'إخفاء' },
];

export const TRANSITIONS: { value: TransitionName; label: string }[] = [
    { value: 'fade', label: 'تلاشي' },
    { value: 'slideLeft', label: 'سحب أفقي' },
    { value: 'slideUp', label: 'سحب رأسي' },
    { value: 'zoom', label: 'زوم' },
    { value: 'wipe', label: 'مسح' },
    { value: 'iris', label: 'دائرة تتوسّع' },
    { value: 'none', label: 'بدون' },
];

export const DURATION_PRESETS = [15, 30, 60, 120, 180, 300] as const;
export const DURATION_MIN = 10;
export const DURATION_MAX = 300;
export const DURATION_STEP = 5;

export function clampDuration(sec: number): number {
    return Math.min(DURATION_MAX, Math.max(DURATION_MIN, Math.round(sec)));
}

/**
 * The reciter decides the length: a 6 second clip makes a 6 second video, even
 * though the manual slider stops at 10.
 */
export function clampAudioDuration(sec: number): number {
    return Math.min(DURATION_MAX, Math.max(1, Math.round(sec)));
}
