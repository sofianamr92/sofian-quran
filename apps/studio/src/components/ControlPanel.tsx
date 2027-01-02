import { useId, useState } from 'react';
import {
    CloseIcon as X,
    FrameIcon,
    OpenIcon,
    PlusIcon,
    SaveIcon,
    DownloadIcon as Download,
    ImageIcon,
    MusicIcon as Music,
    PaletteIcon as Palette,
    RotateCcwIcon as RotateCcw,
    SparklesIcon as Sparkles,
    TimerIcon as Timer,
    TypeIcon as Type,
} from './icons';
import {
    ANIMS,
    BACKGROUNDS,
    DURATION_MAX,
    DURATION_MIN,
    DURATION_PRESETS,
    DURATION_STEP,
    SHAPES,
    THEMES,
    TITLE_FONTS,
    TRANSITIONS,
    VIZ,
    resolvePalette,
    fmtDuration,
    fmtTime,
} from '@sofian/renderer';
import type {
    AnimName,
    Aspect,
    BackgroundName,
    Palette,
    PhotoAdjust,
    SceneAnims,
    SceneTexts,
    ShapeName,
    ThemeName,
    TitleFont,
    TransitionName,
    VizStyle,
} from '@sofian/renderer';
import type { ExportController } from '../hooks/useExport';
import { TEMPLATES } from '../lib/templates';
import type { AudioAnalysis } from '../lib/audioAnalysis';
import type { AiReading } from '../lib/ai';
import { FRAME_RATES, QUALITIES, RESOLUTIONS, estimateBytes, isSupported } from '../lib/exportSettings';
import type { Capability, ExportSettings } from '../lib/exportSettings';
import { Waveform } from './Waveform';
import { BackgroundThumb, FontThumb, ShapeThumb } from './Thumbs';
import { PhotoAdjuster } from './PhotoAdjuster';
import { TemplateCard } from './TemplateCard';
import type { Template } from '../lib/templates';
import { Field, GhostButton, GoldButton, OptionChip, SectionTitle } from './ui';

export interface ControlPanelProps {
    projectName: string;
    onProjectName: (name: string) => void;
    onExportProject: () => void;
    onImportProject: (file: File) => void;
    onStartFresh: () => void;
    onShare: () => void;
    library: { id: string; name: string; updatedAt: number }[];
    onSaveToLibrary: () => void;
    onOpenFromLibrary: (entry: { id: string; name: string; updatedAt: number; data: never }) => void;
    onDeleteFromLibrary: (entry: { id: string; name: string; updatedAt: number; data: never }) => void;
    onTemplate: (template: Template) => void;
    notice: string | null;
    texts: SceneTexts;
    onTexts: (texts: SceneTexts) => void;
    aspect: Aspect;
    onAspect: (aspect: Aspect) => void;
    theme: ThemeName;
    onTheme: (theme: ThemeName) => void;
    shape: ShapeName;
    onShape: (shape: ShapeName) => void;
    anims: SceneAnims;
    onAnims: (anims: SceneAnims) => void;
    viz: VizStyle;
    onViz: (viz: VizStyle) => void;
    duration: number;
    onDuration: (seconds: number) => void;
    photoName: string;
    onPhoto: (file: File) => void;
    onResetPhoto: () => void;
    audioName: string | null;
    photo: HTMLImageElement | null;
    photoAdjust: PhotoAdjust;
    onPhotoAdjust: (adjust: PhotoAdjust) => void;
    titleFont: TitleFont;
    onTitleFont: (font: TitleFont) => void;
    background: BackgroundName;
    onBackground: (name: BackgroundName) => void;
    colors: Partial<Palette>;
    onColors: (colors: Partial<Palette>) => void;
    onResetColors: () => void;
    transition: TransitionName;
    onTransition: (name: TransitionName) => void;
    sceneCount: number;
    exportSettings: ExportSettings;
    onExportSettings: (settings: ExportSettings) => void;
    capabilities: Capability[];
    aiKey: string;
    onAiKey: (key: string) => void;
    aiBusy: boolean;
    aiError: string | null;
    aiResult: AiReading | null;
    onReadAudioWithAi: () => void;
    onApplyAi: () => void;
    analysis: AudioAnalysis | null;
    trimSilence: boolean;
    onTrimSilence: (next: boolean) => void;
    audioError: string | null;
    onAudio: (file: File) => void;
    onClearAudio: () => void;
    onMatchAudio: () => void;
    matchLabel: string | null;
    exporter: ExportController;
}

type TabKey = 'content' | 'shape' | 'motion' | 'audio' | 'export';

function ThumbChip({
    active,
    onClick,
    label,
    children,
}: {
    active: boolean;
    onClick: () => void;
    label: string;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={active}
            className={`flex flex-col items-center gap-1 rounded-xl border p-1 text-[10px] font-bold transition ${
                active ? 'border-[#D4AF37] bg-[#16493E] text-[#F3D77D]' : 'border-white/10 text-[#C8D4CF]'
            }`}
        >
            {children}
            <span className="pb-0.5">{label}</span>
        </button>
    );
}

const COLOR_FIELDS: { key: keyof Palette; label: string }[] = [
    { key: 'bg', label: 'الخلفية' },
    { key: 'surah', label: 'عنوان السورة' },
    { key: 'ayahs', label: 'أرقام الآيات' },
    { key: 'reciter', label: 'اسم القارئ' },
    { key: 'tagline', label: 'السطر العلوي' },
    { key: 'progress', label: 'شريط التقدم' },
    { key: 'viz', label: 'الناقل (الموجة)' },
];

export function ControlPanel(props: ControlPanelProps) {
    const ids = {
        photo: useId(),
        audio: useId(),
        project: useId(),
    };
    const { exporter } = props;
    const [tab, setTab] = useState<TabKey>('content');
    const tabs: { key: TabKey; label: string }[] = [
        { key: 'content', label: 'المحتوى' },
        { key: 'shape', label: 'الشكل' },
        { key: 'motion', label: 'الحركة' },
        { key: 'audio', label: 'الصوت' },
        { key: 'export', label: 'التصدير' },
    ];

    return (
        <div className="space-y-3" data-active={tab}>
            <div className="sticky top-0 z-10 -mx-1 flex gap-1 rounded-xl bg-[#04100D]/95 p-1 backdrop-blur">
                {tabs.map((item) => (
                    <button
                        key={item.key}
                        type="button"
                        onClick={() => setTab(item.key)}
                        aria-pressed={tab === item.key}
                        className={`flex-1 rounded-lg px-1 py-2 text-[11px] font-bold transition ${
                            tab === item.key ? 'bg-[#DFB74E] text-[#071310]' : 'text-[#C8D4CF] hover:bg-white/5'
                        }`}
                    >
                        {item.label}
                    </button>
                ))}
            </div>
            <section data-tab="content" className="panel-section space-y-2.5">
                <SectionTitle icon={SaveIcon}>المشروع</SectionTitle>
                <GhostButton icon={PlusIcon} onClick={props.onShare} className="w-full">
                    انسخ رابط المشروع
                </GhostButton>
                <GhostButton icon={SaveIcon} onClick={props.onSaveToLibrary} className="w-full">
                    احفظ المشروع في مكتبتي
                </GhostButton>
                {props.library.length > 0 ? (
                    <div className="space-y-1.5 rounded-xl border border-[#D4AF37]/20 bg-[#071310] p-2">
                        <span className="text-[11px] font-bold text-[#F3D77D]">مكتبتي ({props.library.length})</span>
                        {props.library.map((entry) => (
                            <div key={entry.id} className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => props.onOpenFromLibrary(entry as never)}
                                    className="min-h-[36px] flex-1 truncate rounded-lg border border-white/10 px-2 text-start text-[11px] text-[#E8F0EC] hover:border-[#DFB74E]/60"
                                >
                                    {entry.name}
                                    <span className="ms-1 text-[9px] text-[#8FA39C]">
                                        {new Date(entry.updatedAt).toLocaleDateString('ar-EG')}
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => props.onDeleteFromLibrary(entry as never)}
                                    className="min-h-[36px] rounded-lg border border-[#F08A8A]/30 px-2 text-[10px] text-[#F08A8A]"
                                >
                                    مسح
                                </button>
                            </div>
                        ))}
                    </div>
                ) : null}
                <input
                    className="text-input"
                    value={props.projectName}
                    onChange={(event) => props.onProjectName(event.target.value)}
                    placeholder="اسم المشروع"
                    aria-label="اسم المشروع"
                />
                <div className="grid grid-cols-3 gap-1.5">
                    <GhostButton icon={SaveIcon} onClick={props.onExportProject}>
                        حفظ ملف
                    </GhostButton>
                    <label
                        htmlFor={ids.project}
                        className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/30 bg-[#16342C] py-2.5 text-xs font-bold text-[#F6F1E6] hover:bg-[#1E463C]"
                    >
                        <OpenIcon className="h-4 w-4" aria-hidden />
                        فتح ملف
                    </label>
                    <input
                        id={ids.project}
                        type="file"
                        accept="application/json,.json"
                        className="sr-only"
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) props.onImportProject(file);
                            event.target.value = '';
                        }}
                    />
                    <GhostButton icon={PlusIcon} onClick={props.onStartFresh}>
                        جديد
                    </GhostButton>
                </div>
                {props.notice ? <p className="text-[11px] leading-5 text-[#A7B9B2]">{props.notice}</p> : null}
            </section>

            <section data-tab="content" className="panel-section space-y-2.5">
                <SectionTitle icon={Sparkles}>القوالب</SectionTitle>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {TEMPLATES.map((template) => (
                        <TemplateCard
                            key={template.id}
                            template={template}
                            photo={props.photo}
                            active={false}
                            onClick={() => props.onTemplate(template)}
                        />
                    ))}
                </div>
            </section>

            <section data-tab="shape" className="panel-section space-y-2.5">
                <SectionTitle icon={FrameIcon}>شكل الفيديو</SectionTitle>
                <div className="grid grid-cols-3 gap-1.5">
                    <OptionChip active={props.aspect === 'portrait'} onClick={() => props.onAspect('portrait')}>
                        طولي 9:16
                    </OptionChip>
                    <OptionChip active={props.aspect === 'landscape'} onClick={() => props.onAspect('landscape')}>
                        عرضي 16:9
                    </OptionChip>
                    <OptionChip active={props.aspect === 'square'} onClick={() => props.onAspect('square')}>
                        مربع 1:1
                    </OptionChip>
                </div>
            </section>

            <section data-tab="content" className="panel-section space-y-3">
                <SectionTitle icon={Type}>النصوص والصورة</SectionTitle>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <Field label="اسم السورة">
                        <input
                            className="text-input"
                            value={props.texts.surah}
                            onChange={(event) => props.onTexts({ ...props.texts, surah: event.target.value })}
                        />
                    </Field>
                    <Field label="رقم الآيات">
                        <input
                            className="text-input"
                            value={props.texts.ayahs}
                            onChange={(event) => props.onTexts({ ...props.texts, ayahs: event.target.value })}
                        />
                    </Field>
                    <Field label="اسم القارئ">
                        <input
                            className="text-input"
                            value={props.texts.reciter}
                            onChange={(event) => props.onTexts({ ...props.texts, reciter: event.target.value })}
                        />
                    </Field>
                    <Field label="وصف أعلى القالب">
                        <input
                            className="text-input"
                            value={props.texts.tagline}
                            onChange={(event) => props.onTexts({ ...props.texts, tagline: event.target.value })}
                        />
                    </Field>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <label
                        htmlFor={ids.photo}
                        className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#D4AF37]/30 bg-[#071310] px-3 py-2 text-[11px] font-bold text-[#F3D77D] hover:border-[#D4AF37]"
                    >
                        <ImageIcon className="h-3.5 w-3.5" aria-hidden />
                        رفع صورة
                    </label>
                    <input
                        id={ids.photo}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) props.onPhoto(file);
                        }}
                    />
                    <span className="truncate text-[11px] text-[#A7B9B2]">{props.photoName}</span>
                    <button
                        type="button"
                        onClick={props.onResetPhoto}
                        className="ms-auto flex min-h-[44px] items-center gap-1 rounded-lg border border-[#D4AF37]/20 px-3 text-[10px] text-[#C8D4CF] hover:border-[#D4AF37]/60"
                    >
                        <RotateCcw className="h-3 w-3" aria-hidden />
                        الصورة الافتراضية
                    </button>
                </div>
            </section>

            <section data-tab="shape" className="panel-section space-y-3">
                <SectionTitle icon={Palette}>الثيم والشكل</SectionTitle>
                <div className="grid grid-cols-3 gap-1.5">
                    {THEMES.map((theme) => (
                        <OptionChip
                            key={theme.value}
                            active={props.theme === theme.value}
                            onClick={() => props.onTheme(theme.value)}
                            swatch={theme.swatch}
                        >
                            {theme.label}
                        </OptionChip>
                    ))}
                </div>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                    {TITLE_FONTS.map((option) => (
                        <ThumbChip
                            key={option.value}
                            active={props.titleFont === option.value}
                            onClick={() => props.onTitleFont(option.value)}
                            label={option.label}
                        >
                            <FontThumb font={option.value} />
                        </ThumbChip>
                    ))}
                    {BACKGROUNDS.map((option) => (
                        <ThumbChip
                            key={option.value}
                            active={props.background === option.value}
                            onClick={() => props.onBackground(option.value)}
                            label={option.label}
                        >
                            <BackgroundThumb background={option.value} theme={props.theme} />
                        </ThumbChip>
                    ))}
                    {SHAPES.map((shape) => (
                        <ThumbChip
                            key={shape.value}
                            active={props.shape === shape.value}
                            onClick={() => props.onShape(shape.value)}
                            label={shape.label}
                        >
                            <ShapeThumb shape={shape.value} theme={props.theme} />
                        </ThumbChip>
                    ))}
                </div>
                <div className="space-y-2 rounded-xl border border-[#D4AF37]/20 bg-[#071310] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#F3D77D]">الألوان</span>
                        <button
                            type="button"
                            onClick={props.onResetColors}
                            className="flex min-h-[32px] items-center gap-1 rounded-lg border border-[#D4AF37]/30 px-2 text-[10px] text-[#C8D4CF] hover:border-[#D4AF37]/70"
                        >
                            <RotateCcw className="h-3 w-3" aria-hidden />
                            ألوان الثيم
                        </button>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {COLOR_FIELDS.map((field) => {
                            const value = resolvePalette(props.theme, props.colors)[field.key];
                            return (
                                <label
                                    key={field.key}
                                    className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/25 px-2 py-1"
                                >
                                    <span className="text-[11px] text-[#CFE0D9]">{field.label}</span>
                                    <span className="flex items-center gap-1.5">
                                        <input
                                            type="color"
                                            aria-label={field.label}
                                            value={value}
                                            onChange={(event) =>
                                                props.onColors({ ...props.colors, [field.key]: event.target.value })
                                            }
                                            className="h-7 w-9 cursor-pointer rounded border border-white/20 bg-transparent p-0"
                                        />
                                        <span className="font-mono text-[10px] text-[#9FB0AA]">{value.toUpperCase()}</span>
                                    </span>
                                </label>
                            );
                        })}
                    </div>
                    <p className="text-[10px] leading-4 text-[#8FA39C]">
                        الألوان دي بتظهر في المعاينة وفي الفيديو اللي بيتصدّر. "ألوان الثيم" بيرجّع ألوان الثيم الأصلي.
                    </p>
                </div>
                <div className="space-y-2 rounded-xl border border-[#D4AF37]/20 bg-[#071310] p-2.5">
                    <span className="text-[11px] font-bold text-[#F3D77D]">مكان الصورة جوه الشكل</span>
                    <PhotoAdjuster
                        photo={props.photo}
                        shape={props.shape}
                        theme={props.theme}
                        adjust={props.photoAdjust}
                        onChange={props.onPhotoAdjust}
                    />
                </div>
            </section>

            <section data-tab="content" className="panel-section space-y-2.5">
                <div className="flex items-center justify-between">
                    <SectionTitle icon={Timer}>المدة</SectionTitle>
                    <span className="text-xs font-bold text-[#F3D77D]">{fmtDuration(props.duration)}</span>
                </div>
                <div className="flex min-h-[44px] items-center">
                    <input
                        type="range"
                        min={DURATION_MIN}
                        max={DURATION_MAX}
                        step={DURATION_STEP}
                        value={props.duration}
                        onChange={(event) => props.onDuration(Number(event.target.value))}
                        className="h-6 w-full cursor-pointer accent-[#D4AF37]"
                        aria-label="مدة الفيديو بالثواني"
                    />
                </div>
                <div className="grid grid-cols-6 gap-1">
                    {DURATION_PRESETS.map((preset) => (
                        <OptionChip
                            key={preset}
                            active={props.duration === preset}
                            onClick={() => props.onDuration(preset)}
                        >
                            {preset >= 60 ? `${preset / 60}د` : `${preset}ث`}
                        </OptionChip>
                    ))}
                </div>
            </section>

            <section data-tab="motion" className="panel-section space-y-2.5">
                <SectionTitle icon={Sparkles}>الحركة والناقل</SectionTitle>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <Field label="أنميشن اسم السورة">
                        <select
                            className="select-input"
                            value={props.anims.surah}
                            onChange={(event) =>
                                props.onAnims({ ...props.anims, surah: event.target.value as AnimName })
                            }
                        >
                            {ANIMS.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </Field>
                    <Field label="أنميشن رقم الآيات">
                        <select
                            className="select-input"
                            value={props.anims.ayahs}
                            onChange={(event) =>
                                props.onAnims({ ...props.anims, ayahs: event.target.value as AnimName })
                            }
                        >
                            {ANIMS.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </Field>
                    <Field label="أنميشن اسم القارئ">
                        <select
                            className="select-input"
                            value={props.anims.reciter}
                            onChange={(event) =>
                                props.onAnims({ ...props.anims, reciter: event.target.value as AnimName })
                            }
                        >
                            {ANIMS.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </Field>
                </div>
                <Field label={`الانتقال بين المشاهد (${props.sceneCount} مشهد)`}>
                    <select
                        value={props.transition}
                        onChange={(event) => props.onTransition(event.target.value as TransitionName)}
                        className="w-full rounded-xl border border-white/10 bg-[#071310] px-3 py-2 text-[12px] text-[#E8F0EC]"
                    >
                        {TRANSITIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                </Field>
                <Field label="ناقل الصوت">
                    <select
                        className="select-input"
                        value={props.viz}
                        onChange={(event) => props.onViz(event.target.value as VizStyle)}
                    >
                        {VIZ.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                </Field>
            </section>

            <section data-tab="audio" className="panel-section space-y-2.5">
                <SectionTitle icon={Music}>الصوت</SectionTitle>
                <div className="flex flex-wrap items-center gap-2">
                    <label
                        htmlFor={ids.audio}
                        className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#D4AF37]/30 bg-[#071310] px-3 py-2 text-[11px] font-bold text-[#F3D77D] hover:border-[#D4AF37]"
                    >
                        <Music className="h-3.5 w-3.5" aria-hidden />
                        رفع التلاوة
                    </label>
                    <input
                        id={ids.audio}
                        type="file"
                        accept="audio/*"
                        className="sr-only"
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) props.onAudio(file);
                        }}
                    />
                    <span className="truncate text-[11px] text-[#A7B9B2]">{props.audioName ?? 'مفيش صوت مرفوع'}</span>
                    {props.audioName ? (
                        <button
                            type="button"
                            onClick={props.onClearAudio}
                            className="ms-auto flex min-h-[44px] items-center gap-1 rounded-lg border border-[#D4AF37]/20 px-3 text-[10px] text-[#C8D4CF] hover:border-[#D4AF37]/60"
                        >
                            <X className="h-3 w-3" aria-hidden />
                            إزالة
                        </button>
                    ) : null}
                </div>
                {props.audioError ? <p className="text-[11px] text-[#F08A8A]">{props.audioError}</p> : null}
                <div className="space-y-2 rounded-xl border border-[#D4AF37]/15 bg-[#071310] p-2.5">
                    <span className="text-[11px] font-bold text-[#F3D77D]">قراءة التلاوة بالـAI</span>
                    <p className="text-[10px] leading-relaxed text-[#8FA39C]">
                        شغالة على طول من غير مفتاح — النداء بيروح على خدمة الاستوديو اللي شايلة المفتاح.
                    </p>
                    <GhostButton icon={Sparkles} onClick={props.onReadAudioWithAi} disabled={props.aiBusy}>
                        {props.aiBusy ? 'بقرأ الصوت…' : 'اقرأ الصوت واقترح السورة'}
                    </GhostButton>
                    <input
                        type="password"
                        value={props.aiKey}
                        onChange={(event) => props.onAiKey(event.target.value)}
                        placeholder="احتياطي: مفتاح Gemini بتاعك (اختياري)"
                        className="w-full rounded-lg border border-white/10 bg-[#04100D] px-2 py-2 text-[11px] text-[#E8F0EC]"
                    />
                    <p className="text-[10px] leading-relaxed text-[#8FA39C]">
                        لو الخدمة وقعت، بيتستخدم المفتاح ده. بيتخزن في المتصفح ده بس — مش في الموقع ولا في الكود.
                    </p>
                    {props.aiError ? <p className="text-[11px] text-[#F08A8A]">{props.aiError}</p> : null}
                    {props.aiResult ? (
                        <div className="space-y-1.5">
                            <p className="text-[11px] text-[#C8D4CF]">
                                {props.aiResult.surah || 'سورة غير معروفة'} — {props.aiResult.ayahs || 'آيات غير محددة'}
                                {props.aiResult.reciter ? ` — ${props.aiResult.reciter}` : ''} (ثقة {props.aiResult.confidence})
                            </p>
                            <GhostButton onClick={props.onApplyAi}>طبّق على النصوص</GhostButton>
                        </div>
                    ) : null}
                </div>
                {props.analysis ? (
                    <div className="space-y-2 rounded-xl border border-[#D4AF37]/15 bg-[#071310] p-2.5">
                        <Waveform analysis={props.analysis} trimSilence={props.trimSilence} />
                        <p className="text-[11px] leading-relaxed text-[#C8D4CF]">
                            قراءة الصوت: التلاوة {fmtTime(props.analysis.duration)}، الكلام من{' '}
                            {fmtTime(props.analysis.speechStart)} لـ {fmtTime(props.analysis.speechEnd)} — يعني{' '}
                            {fmtTime(props.analysis.trimmedDuration)} نافعة. الصمت{' '}
                            {Math.round(props.analysis.silenceRatio * 100)}٪، الإيقاع {props.analysis.pace}.
                        </p>
                        <label className="flex items-center gap-2 text-[11px] font-bold text-[#F3D77D]">
                            <input
                                type="checkbox"
                                checked={props.trimSilence}
                                onChange={(event) => props.onTrimSilence(event.target.checked)}
                                className="h-4 w-4 accent-[#D4AF37]"
                            />
                            اقتطع الصمت من الأول والآخر (الفيديو يبقى بطول الكلام)
                        </label>
                    </div>
                ) : null}
                {props.matchLabel ? (
                    <GhostButton icon={Timer} onClick={props.onMatchAudio} className="w-full">
                        {props.matchLabel}
                    </GhostButton>
                ) : null}
            </section>

            <section data-tab="export" className="panel-section space-y-3">
                <SectionTitle icon={Download}>إعدادات التصدير</SectionTitle>
                <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-[#A7B9B2]">الدقة</span>
                    <div className="grid grid-cols-3 gap-2">
                        {RESOLUTIONS.map((option) => {
                            const resSupported =
                                props.capabilities.length === 0 ||
                                FRAME_RATES.some((rate) => isSupported(props.capabilities, option.value, rate.value));
                            const active = props.exportSettings.resolution === option.value;
                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    disabled={!resSupported}
                                    onClick={() => props.onExportSettings({ ...props.exportSettings, resolution: option.value })}
                                    className={`min-h-[52px] rounded-xl border px-2 py-1.5 text-[11px] font-bold transition ${
                                        active
                                            ? 'border-[#DFB74E] bg-[#DFB74E]/15 text-[#F3D77D]'
                                            : 'border-white/10 text-[#C8D4CF]'
                                    } ${resSupported ? 'hover:border-[#DFB74E]/60' : 'cursor-not-allowed opacity-35'}`}
                                >
                                    <span className="block">{option.label}</span>
                                    <span className="block text-[9px] font-normal text-[#8FA39C]">
                                        {resSupported ? option.note : 'المتصفح مش بيدعمها'}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>
                <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-[#A7B9B2]">الإطارات في الثانية</span>
                    <div className="grid grid-cols-3 gap-2">
                        {FRAME_RATES.map((rate) => {
                            const rateSupported =
                                props.capabilities.length === 0 ||
                                isSupported(props.capabilities, props.exportSettings.resolution, rate.value);
                            const active = props.exportSettings.fps === rate.value;
                            return (
                                <button
                                    key={rate.value}
                                    type="button"
                                    disabled={!rateSupported}
                                    onClick={() => props.onExportSettings({ ...props.exportSettings, fps: rate.value })}
                                    className={`min-h-[40px] rounded-xl border text-[11px] font-bold transition ${
                                        active
                                            ? 'border-[#DFB74E] bg-[#DFB74E]/15 text-[#F3D77D]'
                                            : 'border-white/10 text-[#C8D4CF]'
                                    } ${rateSupported ? 'hover:border-[#DFB74E]/60' : 'cursor-not-allowed opacity-35'}`}
                                >
                                    {rate.label}
                                </button>
                            );
                        })}
                    </div>
                </div>
                <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-[#A7B9B2]">جودة الصورة</span>
                    <div className="grid grid-cols-3 gap-2">
                        {QUALITIES.map((tier) => {
                            const active = props.exportSettings.quality === tier.value;
                            return (
                                <button
                                    key={tier.value}
                                    type="button"
                                    onClick={() => props.onExportSettings({ ...props.exportSettings, quality: tier.value })}
                                    className={`min-h-[52px] rounded-xl border px-2 py-1.5 text-[11px] font-bold transition ${
                                        active
                                            ? 'border-[#DFB74E] bg-[#DFB74E]/15 text-[#F3D77D]'
                                            : 'border-white/10 text-[#C8D4CF] hover:border-[#DFB74E]/60'
                                    }`}
                                >
                                    <span className="block">{tier.label}</span>
                                    <span className="block text-[9px] font-normal text-[#8FA39C]">{tier.note}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
                <p className="rounded-xl border border-[#DFB74E]/20 bg-[#071310] px-3 py-2 text-[11px] text-[#F3D77D]">
                    الحجم المتوقع:{' '}
                    <span className="font-bold">
                        ~{(estimateBytes(props.exportSettings, props.aspect, props.duration) / 1024 / 1024).toFixed(1)} ميجا
                    </span>{' '}
                    لمدة {fmtTime(props.duration)}
                </p>
            </section>

            <section data-tab="export" className="panel-section space-y-2.5">
                <SectionTitle icon={Download}>التصدير</SectionTitle>
                <div className="grid grid-cols-2 gap-2">
                    <GoldButton
                        icon={Download}
                        onClick={exporter.start}
                        disabled={exporter.status === 'recording'}
                    >
                        {exporter.status === 'recording' ? 'جارٍ التسجيل...' : 'تنزيل الفيديو'}
                    </GoldButton>
                    <GhostButton onClick={exporter.cancel} disabled={exporter.status === 'idle'}>
                        إلغاء
                    </GhostButton>
                </div>
                <GhostButton icon={Download} onClick={exporter.startBatch} disabled={exporter.status !== 'idle'}>
                    تنزيل 9:16 و16:9 مع بعض
                </GhostButton>
                {exporter.status === 'recording' ? (
                    <div className="space-y-1.5">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                                className="h-full rounded-full bg-[#DFB74E] transition-[width]"
                                style={{ width: `${exporter.progress}%` }}
                            />
                        </div>
                        <p className="text-[11px] text-[#C8D4CF]">
                            جارٍ التسجيل ({fmtTime(exporter.elapsed)} / {fmtTime(props.duration)}) —{' '}
                            {exporter.progress}%
                        </p>
                    </div>
                ) : null}
                {exporter.note ? <p className="text-[11px] leading-5 text-[#A7B9B2]">{exporter.note}</p> : null}
            </section>
        </div>
    );
}
