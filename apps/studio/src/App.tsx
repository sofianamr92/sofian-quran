import { useCallback, useEffect, useRef, useState } from 'react';
import {
    clampAudioDuration,
    clampDuration,
    createParticles,
    fmtTime,
    getLayout,
    renderFrame,
} from '@sofian/renderer';
import type {
    AnimName,
    Aspect,
    BackgroundName,
    Palette,
    RenderState,
    SceneAnims,
    SceneSpan,
    SceneTexts,
    PhotoAdjust,
    ShapeName,
    ThemeName,
    TitleFont,
    TransitionName,
    VizStyle,
} from '@sofian/renderer';
import { ControlPanel } from './components/ControlPanel';
import { PreviewColumn } from './components/PreviewColumn';
import { useAudioGraph } from './hooks/useAudioGraph';
import { useExport } from './hooks/useExport';
import { ensureFonts } from './lib/fonts';
import defaultPhoto from './assets/portrait-default.jpg';
import { analyzeAudio } from './lib/audioAnalysis';
import { DEFAULT_EXPORT, bestSupported, probeCapabilities } from './lib/exportSettings';
import { DEFAULT_PHOTO_ADJUST, parseColors } from './lib/project';
import { buildShareUrl, readShareFromUrl } from './lib/share';
import { deleteProject, listProjects, newProjectId, saveProject } from './lib/library';
import type { LibraryEntry } from './lib/library';
import { loadKey, readRecitation, saveKey, toWavBase64 } from './lib/ai';
import type { AiReading } from './lib/ai';
import type { Capability, ExportSettings } from './lib/exportSettings';
import type { AudioAnalysis } from './lib/audioAnalysis';
import { loadImage, saveBlob } from './lib/media';
import { DEFAULT_SETTINGS, dataUrlToFile, parseProject, projectFileName, toProjectFile } from './lib/project';
import type { ProjectData } from './lib/project';
import { clearLocalProject, loadLocalProject, saveLocalProject } from './lib/projectStore';
import type { Template } from './lib/templates';

const DEFAULT_PHOTO = defaultPhoto;

export function App() {
    const [projectName, setProjectName] = useState(DEFAULT_SETTINGS.name);
    const [texts, setTexts] = useState<SceneTexts>(DEFAULT_SETTINGS.texts);
    const [anims, setAnims] = useState<SceneAnims>(DEFAULT_SETTINGS.anims);
    const [viz, setViz] = useState<VizStyle>(DEFAULT_SETTINGS.viz);
    const [duration, setDuration] = useState(DEFAULT_SETTINGS.duration);
    const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
    const [photoName, setPhotoName] = useState('الصورة الافتراضية');
    const [audioName, setAudioName] = useState<string | null>(null);
    const [audioError, setAudioError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [savedAt, setSavedAt] = useState<string | null>(null);
    const [isPlaying, setIsPlaying] = useState(true);
    const [clean, setClean] = useState(false);

    // ?aspect=square&shape=star&theme=amber lets QA open any variant directly.
    const [aspect, setAspect] = useState<Aspect>(() => {
        const value = new URLSearchParams(window.location.search).get('aspect');
        const allowed: Aspect[] = ['portrait', 'landscape', 'square'];
        return allowed.includes(value as Aspect) ? (value as Aspect) : DEFAULT_SETTINGS.aspect;
    });

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const audioRef = useRef<HTMLAudioElement>(null);
    const audioUrlRef = useRef<string | null>(null);
    const audioBufferRef = useRef<AudioBuffer | null>(null);
    const photoDataUrlRef = useRef<string | null>(null);
    const audioDataUrlRef = useRef<string | null>(null);

    const layout = getLayout(aspect);

    const particlesRef = useRef(createParticles(40, layout.width, layout.height));
    const playingRef = useRef(true);
    const startRef = useRef(0);
    const pausedRef = useRef(0);
    const durationRef = useRef(duration);
    const [analysis, setAnalysis] = useState<AudioAnalysis | null>(null);
    const [trimSilence, setTrimSilence] = useState(true);
    const audioStartRef = useRef(0);
    const [exportSettings, setExportSettings] = useState<ExportSettings>(() => {
        // ?res=1080&fps=60&q=low lets the export harness drive the panel.
        const params = new URLSearchParams(window.location.search);
        const res = params.get('res');
        const fps = Number(params.get('fps'));
        const q = params.get('q');
        return {
            resolution: res === '720' || res === '1080' || res === '2160' ? res : DEFAULT_EXPORT.resolution,
            fps: fps === 24 || fps === 30 || fps === 60 ? (fps as ExportSettings['fps']) : DEFAULT_EXPORT.fps,
            quality: q === 'low' || q === 'medium' || q === 'high' ? q : DEFAULT_EXPORT.quality,
        };
    });
    const [capabilities, setCapabilities] = useState<Capability[]>([]);
    const [theme, setTheme] = useState<ThemeName>(() => {
        const value = new URLSearchParams(window.location.search).get('theme');
        const allowed: ThemeName[] = ['emerald', 'royal', 'obsidian', 'amber', 'wine', 'mint'];
        return allowed.includes(value as ThemeName) ? (value as ThemeName) : DEFAULT_SETTINGS.theme;
    });
    const [shape, setShape] = useState<ShapeName>(() => {
        const value = new URLSearchParams(window.location.search).get('shape');
        const allowed: ShapeName[] = [
            'arch',
            'archPointed',
            'circle',
            'oval',
            'rounded',
            'rect',
            'octagon',
            'diamond',
            'star',
            'heart',
            'shield',
            'leaf',
        ];
        return allowed.includes(value as ShapeName) ? (value as ShapeName) : DEFAULT_SETTINGS.shape;
    });
    const [photoAdjust, setPhotoAdjust] = useState<PhotoAdjust>(() => {
        // ?px=0&py=0.2&pz=1.3 lets QA open a panned photo directly.
        const params = new URLSearchParams(window.location.search);
        const num = (key: string, fallback: number) => {
            const value = Number(params.get(key));
            return Number.isFinite(value) && params.has(key) ? value : fallback;
        };
        return {
            x: Math.max(-0.9, Math.min(0.9, num('px', 0))),
            y: Math.max(-0.9, Math.min(0.9, num('py', 0))),
            scale: Math.max(1, Math.min(2.5, num('pz', 1))),
        };
    });
    const [titleFont, setTitleFont] = useState<TitleFont>(() => {
        const value = new URLSearchParams(window.location.search).get('font');
        const allowed: TitleFont[] = ['amiri', 'reem', 'naskh'];
        return allowed.includes(value as TitleFont) ? (value as TitleFont) : 'amiri';
    });
    const [background, setBackground] = useState<BackgroundName>(() => {
        const value = new URLSearchParams(window.location.search).get('bg');
        const allowed: BackgroundName[] = ['plain', 'ornament', 'stars', 'rays', 'rings', 'mesh', 'sweep', 'none'];
        return allowed.includes(value as BackgroundName) ? (value as BackgroundName) : 'ornament';
    });
    // ?c=bg:ff0000,surah:00ff00 — QA hook so an export can be checked for colours.
    const [colors, setColors] = useState<Partial<Palette>>(() => {
        const raw = new URLSearchParams(window.location.search).get('c');
        if (!raw) return {};
        const out: Record<string, string> = {};
        raw.split(',').forEach((pair) => {
            const [key, value] = pair.split(':');
            if (key && value && /^[0-9a-fA-F]{6}$/.test(value)) out[key] = `#${value}`;
        });
        return out as Partial<Palette>;
    });
    const [library, setLibrary] = useState<LibraryEntry[]>([]);
    const [libraryId, setLibraryId] = useState<string | null>(null);
    const [aiKey, setAiKey] = useState(() => loadKey());
    const [aiBusy, setAiBusy] = useState(false);
    const [aiError, setAiError] = useState<string | null>(null);
    const [aiResult, setAiResult] = useState<AiReading | null>(null);

    const [transition, setTransition] = useState<TransitionName>(() => {
        const value = new URLSearchParams(window.location.search).get('tr');
        const allowed: TransitionName[] = ['none', 'fade', 'slideLeft', 'slideUp', 'zoom', 'wipe', 'iris'];
        return allowed.includes(value as TransitionName) ? (value as TransitionName) : 'fade';
    });

    // ?secs=6 shortens the reel, so long-export QA (4K) stays quick.
    useEffect(() => {
        const secs = Number(new URLSearchParams(window.location.search).get('secs') ?? '0');
        if (Number.isFinite(secs) && secs > 0) {
            durationRef.current = clampDuration(secs);
            setDuration(clampDuration(secs));
        }
    }, []);
    const hasAudioRef = useRef(false);
    const exportingRef = useRef(false);
    const defaultPhotoRef = useRef<HTMLImageElement | null>(null);
    const restoredRef = useRef(false);

    const audio = useAudioGraph(audioRef);

    // Scenes come from the recitation's own pauses; without audio there is one.
    const scenes: SceneSpan[] | undefined = (() => {
        if (!analysis || !audioName) return undefined;
        const offset = trimSilence ? analysis.speechStart : 0;
        const spans = analysis.segments
            .map((segment) => ({
                start: Math.max(0, segment.start - offset),
                end: Math.min(duration, segment.end - offset),
            }))
            .filter((span) => span.end - span.start > 0.5);
        if (spans.length < 2) return undefined;

        // Number the ayahs across the scenes: "الآيات 1 – 13" over 3 scenes
        // becomes 1–4, 5–9, 10–13 so each scene shows its own part.
        const numbers = (texts.ayahs.match(/\d+/g) ?? []).map(Number);
        if (numbers.length === 0) return spans;
        const first = numbers[0];
        const last = numbers.length > 1 ? numbers[numbers.length - 1] : first;
        const total = Math.max(1, last - first + 1);
        return spans.map((span, index) => {
            const from = first + Math.floor((index * total) / spans.length);
            const to = first + Math.floor(((index + 1) * total) / spans.length) - 1;
            const label =
                total === spans.length
                    ? `الآية ${from}`
                    : to > from
                      ? `الآيات ${from} – ${to}`
                      : `الآية ${from}`;
            return { ...span, ayah: label };
        });
    })();

    const scene: RenderState = {
        layout,
        theme,
        shape,
        texts,
        anims,
        viz,
        duration,
        background,
        titleFont,
        photoAdjust,
        scenes,
        transition,
        colors,
        transitionDuration: 0.6,
        photo,
        levels: null,
        particles: particlesRef.current,
        advanceParticles: isPlaying,
        showProgress: true,
    };
    const sceneRef = useRef(scene);
    sceneRef.current = scene;
    const exportSettingsRef = useRef(exportSettings);
    exportSettingsRef.current = exportSettings;

    // What this device can actually encode, asked once per frame shape.
    useEffect(() => {
        let cancelled = false;
        void probeCapabilities(aspect).then((list) => {
            if (cancelled) return;
            setCapabilities(list);
            setExportSettings((current) => bestSupported(list, current));
        });
        return () => {
            cancelled = true;
        };
    }, [aspect]);

    const refreshLibrary = useCallback(() => {
        void listProjects().then(setLibrary);
    }, []);

    useEffect(() => {
        refreshLibrary();
    }, [refreshLibrary]);

    // A share link wins over the last autosaved project.
    useEffect(() => {
        const shared = readShareFromUrl();
        if (!shared) return;
        setProjectName(shared.name);
        setAspect(shared.aspect);
        setTheme(shared.theme);
        setShape(shared.shape);
        setViz(shared.viz);
        setTitleFont(shared.titleFont);
        setBackground(shared.background);
        setTransition(shared.transition);
        setTexts(shared.texts);
        setAnims(shared.anims);
        setPhotoAdjust(shared.photoAdjust ?? DEFAULT_PHOTO_ADJUST);
        durationRef.current = shared.duration;
        setDuration(shared.duration);
        restoredRef.current = true;
    }, []);

    // Fonts and the default portrait must be ready before the first frame.
    useEffect(() => {
        let cancelled = false;
        void (async () => {
            const [img] = await Promise.all([loadImage(DEFAULT_PHOTO).catch(() => null), ensureFonts()]);
            if (cancelled) return;
            defaultPhotoRef.current = img;
            if (img) setPhoto((current) => current ?? img);
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    // A new frame size needs dust that fills it.
    useEffect(() => {
        particlesRef.current = createParticles(40, layout.width, layout.height);
    }, [layout.width, layout.height]);

    // The one animation loop: preview frames come from the same renderer the export uses.
    useEffect(() => {
        let frame = 0;
        const tick = (now: number) => {
            const ctx = canvasRef.current?.getContext('2d');
            if (ctx && !exportingRef.current) {
                const total = durationRef.current;
                let t = playingRef.current ? (now - startRef.current) / 1000 : pausedRef.current;
                if (playingRef.current && t >= total) {
                    startRef.current = now;
                    t = 0;
                    const el = audioRef.current;
                    if (el && hasAudioRef.current) el.currentTime = audioStartRef.current;
                }
                const state = sceneRef.current;
                state.levels = hasAudioRef.current && playingRef.current ? audio.getLevels(32) : null;
                renderFrame(ctx, state, t);
            }
            frame = requestAnimationFrame(tick);
        };
        // ?t=6 starts the preview six seconds in, for screenshots and QA.
        const fromQuery = Number(new URLSearchParams(window.location.search).get('t') ?? '0');
        startRef.current = performance.now() - (Number.isFinite(fromQuery) ? fromQuery : 0) * 1000;
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [audio]);

    const setDurationValue = useCallback((next: number) => {
        durationRef.current = next;
        if (pausedRef.current > next) pausedRef.current = 0;
        setDuration(next);
    }, []);

    const applyManualDuration = useCallback(
        (seconds: number) => setDurationValue(clampDuration(seconds)),
        [setDurationValue],
    );

    const setDurationFromAudio = useCallback(
        (seconds: number) => setDurationValue(clampAudioDuration(seconds)),
        [setDurationValue],
    );

    const togglePlay = useCallback(() => {
        const next = !playingRef.current;
        playingRef.current = next;
        setIsPlaying(next);

        if (next) {
            startRef.current = performance.now() - pausedRef.current * 1000;
            const el = audioRef.current;
            if (el && hasAudioRef.current) {
                audio.ensure();
                el.currentTime = audioStartRef.current + (pausedRef.current % (el.duration || durationRef.current));
                void el.play().catch(() => undefined);
            }
        } else {
            pausedRef.current = ((performance.now() - startRef.current) / 1000) % durationRef.current;
            audio.pause();
        }
    }, [audio]);

    const restart = useCallback(() => {
        pausedRef.current = 0;
        startRef.current = performance.now();
        const el = audioRef.current;
        if (el && hasAudioRef.current) {
            audio.ensure();
            el.currentTime = audioStartRef.current;
            if (playingRef.current) void el.play().catch(() => undefined);
        }
    }, [audio]);

    const handlePhoto = useCallback((file: File) => {
        const url = URL.createObjectURL(file);
        void loadImage(url)
            .then((img) => {
                setPhoto(img);
                setPhotoName(file.name);
                URL.revokeObjectURL(url);
                const reader = new FileReader();
                reader.onload = () => {
                    photoDataUrlRef.current = typeof reader.result === 'string' ? reader.result : null;
                };
                reader.readAsDataURL(file);
            })
            .catch(() => {
                setPhotoName('الصيغة غير مدعومة — استخدم JPG أو PNG');
                URL.revokeObjectURL(url);
            });
    }, []);

    const resetPhoto = useCallback(() => {
        if (defaultPhotoRef.current) {
            setPhoto(defaultPhotoRef.current);
            setPhotoName('الصورة الافتراضية');
            photoDataUrlRef.current = null;
        }
    }, []);

    /**
     * The reciter drives everything: its decoded buffer sets the video length,
     * feeds the export audio track, and keeps the preview in step.
     */
    const handleAudio = useCallback(
        (file: File) => {
            setAudioError(null);
            if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
            const url = URL.createObjectURL(file);
            audioUrlRef.current = url;
            hasAudioRef.current = true;
            setAudioName(file.name);

            const el = audioRef.current;
            if (el) {
                el.src = url;
                el.load();
            }

            const reader = new FileReader();
            reader.onload = () => {
                audioDataUrlRef.current = typeof reader.result === 'string' ? reader.result : null;
            };
            reader.readAsDataURL(file);

            void file
                .arrayBuffer()
                .then(async (bytes) => {
                    const ctx = new AudioContext();
                    try {
                        const decoded = await ctx.decodeAudioData(bytes);
                        audioBufferRef.current = decoded;
                        const result = await analyzeAudio(decoded);
                        setAnalysis(result);
                        audioStartRef.current = trimSilence ? result.speechStart : 0;
                        setDurationFromAudio(trimSilence ? result.trimmedDuration : result.duration);
                    } finally {
                        void ctx.close();
                    }
                })
                .catch(() => {
                    audioBufferRef.current = null;
                    audioDataUrlRef.current = null;
                    setAudioError('مقدرتش أقرا الصوت ده — جرّب MP3 أو WAV أو M4A.');
                });

            restart();
        },
        [restart, setDurationFromAudio, trimSilence],
    );

    const clearAudio = useCallback(() => {
        const el = audioRef.current;
        if (el) {
            el.pause();
            el.removeAttribute('src');
            el.load();
        }
        if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
        audioBufferRef.current = null;
        audioDataUrlRef.current = null;
        hasAudioRef.current = false;
        audioStartRef.current = 0;
        setAnalysis(null);
        setAudioName(null);
        setAudioError(null);
    }, []);

    const matchAudio = useCallback(() => {
        if (!analysis) return;
        audioStartRef.current = trimSilence ? analysis.speechStart : 0;
        setDurationFromAudio(trimSilence ? analysis.trimmedDuration : analysis.duration);
    }, [analysis, trimSilence, setDurationFromAudio]);

    /** Turns the silence trim on or off and re-times the video to match. */
    const applyTrimSilence = useCallback(
        (next: boolean) => {
            setTrimSilence(next);
            if (!analysis) return;
            audioStartRef.current = next ? analysis.speechStart : 0;
            setDurationFromAudio(next ? analysis.trimmedDuration : analysis.duration);
            restart();
        },
        [analysis, restart, setDurationFromAudio],
    );

    const changeAiKey = useCallback((key: string) => {
        setAiKey(key);
        saveKey(key);
    }, []);

    /** Sends the first 20 seconds of the recitation to Gemini for a reading. */
    const readAudioWithAi = useCallback(() => {
        const buffer = audioBufferRef.current;
        if (!buffer) {
            setAiError('ارفع التلاوة الأول.');
            return;
        }
        setAiError(null);
        setAiBusy(true);
        setAiResult(null);
        void (async () => {
            try {
                const clip = toWavBase64(buffer, 45, audioStartRef.current);
                const reading = await readRecitation(aiKey, clip);
                setAiResult(reading);
            } catch (error) {
                setAiError(error instanceof Error ? error.message : 'حصل خطأ');
            } finally {
                setAiBusy(false);
            }
        })();
    }, [aiKey]);

    const applyAiReading = useCallback(() => {
        if (!aiResult) return;
        setTexts((current) => ({
            ...current,
            surah: aiResult.surah || current.surah,
            ayahs: aiResult.ayahs || current.ayahs,
            reciter: aiResult.reciter || current.reciter,
        }));
        setNotice('النصوص اتحدّثت من قراءة الـAI — راجعها قبل التصدير.');
    }, [aiResult]);

    /** Copies a link that rebuilds this look for whoever opens it. */
    const shareProject = useCallback(() => {
        const url = buildShareUrl({
            v: 1,
            name: projectName,
            aspect,
            theme,
            shape,
            viz,
            titleFont,
            background,
            transition,
            duration,
            texts,
            anims,
            photoAdjust,
            colors,
        });
        void navigator.clipboard?.writeText(url).then(
            () => setNotice('اتنسخ رابط المشروع — ابعته لأي حد يفتحه بنفس الشكل.'),
            () => setNotice(url),
        );
    }, [projectName, aspect, theme, shape, viz, titleFont, background, transition, duration, texts, anims, photoAdjust, colors]);

    const currentProject = useCallback(
        (): ProjectData => ({
            version: 1,
            savedAt: new Date().toISOString(),
            settings: { name: projectName, aspect, theme, shape, viz, duration, texts, anims, photoAdjust, colors },
            media: {
                photoDataUrl: photoDataUrlRef.current,
                audioDataUrl: audioDataUrlRef.current,
                audioName,
            },
        }),
        [projectName, aspect, theme, shape, viz, duration, texts, anims, audioName, photoAdjust],
    );

    const applyProject = useCallback(
        (project: ProjectData) => {
            const { settings, media } = project;
            setProjectName(settings.name);
            setAspect(settings.aspect);
            setTheme(settings.theme);
            setShape(settings.shape);
            setViz(settings.viz);
            setTexts(settings.texts);
            setAnims(settings.anims);
            setDurationValue(settings.duration);
            setPhotoAdjust(settings.photoAdjust ?? DEFAULT_PHOTO_ADJUST);
            setColors(parseColors(settings.colors));

            if (media.photoDataUrl) {
                photoDataUrlRef.current = media.photoDataUrl;
                void loadImage(media.photoDataUrl)
                    .then((img) => {
                        setPhoto(img);
                        setPhotoName('صورة المشروع');
                    })
                    .catch(() => undefined);
            }

            if (media.audioDataUrl && media.audioName) {
                void dataUrlToFile(media.audioDataUrl, media.audioName, 'audio/mpeg').then((file) => {
                    audioDataUrlRef.current = media.audioDataUrl;
                    handleAudio(file);
                });
            } else {
                clearAudio();
            }
        },
        [clearAudio, handleAudio, setDurationValue],
    );

    // Restore the last session once, after the defaults are in place.
    useEffect(() => {
        if (restoredRef.current) return;
        restoredRef.current = true;
        // A QA link (?shape=…&theme=…&bg=…) wins over the last autosaved project.
        const params = new URLSearchParams(window.location.search);
        if (
            params.has('shape') ||
            params.has('theme') ||
            params.has('bg') ||
            params.has('tr') ||
            params.has('px') ||
            params.has('py') ||
            params.has('pz')
        )
            return;
        void loadLocalProject().then((project) => {
            if (!project) return;
            applyProject(project);
            setNotice('رجّعت آخر مشروع كنت شغال عليه.');
        });
    }, [applyProject]);

    // Autosave: settings on every change, media alongside.
    useEffect(() => {
        const timer = window.setTimeout(() => {
            void saveLocalProject(currentProject()).then(() => {
                setSavedAt(new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }));
            });
        }, 1200);
        return () => window.clearTimeout(timer);
    }, [currentProject]);

    const exportProjectFile = useCallback(() => {
        saveBlob(toProjectFile(currentProject()), projectFileName(projectName));
        setNotice('نزل ملف المشروع. تقدر تفتحه على أي جهاز.');
    }, [currentProject, projectName]);

    const importProjectFile = useCallback(
        (file: File) => {
            const reader = new FileReader();
            reader.onload = () => {
                try {
                    const parsed = parseProject(JSON.parse(String(reader.result)));
                    applyProject(parsed);
                    setNotice(`فتحت مشروع «${parsed.settings.name}».`);
                } catch {
                    setNotice('الملف ده مش ملف مشروع صالح.');
                }
            };
            reader.readAsText(file);
        },
        [applyProject],
    );

    const saveToLibrary = useCallback(() => {
        const data = currentProject();
        const id = libraryId ?? newProjectId();
        void saveProject({ id, name: data.settings.name, updatedAt: Date.now(), data }).then((ok) => {
            setLibraryId(id);
            refreshLibrary();
            setNotice(ok ? 'المشروع اتحفظ في مكتبتك على الجهاز ده.' : 'مقدرتش أحفظ — مساحة المتصفح ممكن تكون مليانة.');
        });
    }, [currentProject, libraryId, refreshLibrary]);

    const openFromLibrary = useCallback(
        (entry: LibraryEntry) => {
            applyProject(entry.data);
            setLibraryId(entry.id);
            setNotice(`فتحت "${entry.name}" من مكتبتك.`);
        },
        [applyProject],
    );

    const removeFromLibrary = useCallback(
        (entry: LibraryEntry) => {
            void deleteProject(entry.id).then(() => {
                if (libraryId === entry.id) setLibraryId(null);
                refreshLibrary();
                setNotice(`مسحت "${entry.name}".`);
            });
        },
        [libraryId, refreshLibrary],
    );


    const resetColors = useCallback(() => {
        setColors({});
        setNotice('ألوان الثيم رجعت زي الأصل.');
    }, []);

    const applyTemplate = useCallback(
        (template: Template) => {
            setTheme(template.theme);
            setShape(template.shape);
            setViz(template.viz);
            setAspect(template.aspect);
            setAnims(template.anims);
            setTexts(template.texts);
            if (template.bg) setBackground(template.bg);
            if (template.font) setTitleFont(template.font);
            if (template.transition) setTransition(template.transition);
            setDurationValue(clampDuration(template.duration));
            setProjectName(template.name);
            setNotice(`قالب «${template.name}» اتطبق. عدّل اللي تحبه.`);
        },
        [setDurationValue],
    );

    const startFresh = useCallback(() => {
        void clearLocalProject();
        setProjectName(DEFAULT_SETTINGS.name);
        setColors({});
        setTheme(DEFAULT_SETTINGS.theme);
        setShape(DEFAULT_SETTINGS.shape);
        setViz(DEFAULT_SETTINGS.viz);
        setAspect(DEFAULT_SETTINGS.aspect);
        setAnims(DEFAULT_SETTINGS.anims);
        setTexts(DEFAULT_SETTINGS.texts);
        setDurationValue(DEFAULT_SETTINGS.duration);
        resetPhoto();
        clearAudio();
        setNotice('بدأت مشروع جديد.');
    }, [clearAudio, resetPhoto, setDurationValue]);

    const exporter = useExport({
        canvasRef,
        audioRef,
        layout,
        scene: () => sceneRef.current,
        audioBuffer: () => audioBufferRef.current,
        audioOffset: () => audioStartRef.current,
        settings: () => exportSettingsRef.current,
        duration,
        hasAudio: audioName !== null,
        exportingRef,
        ensureAudio: audio.ensure,
        audioTracks: audio.audioTracks,
    });

    return (
        <div className="min-h-screen p-3 pb-28 sm:p-5 sm:pb-24">
            <header className="mb-4 flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-[#D4AF37]/40 bg-[#0A1815] text-lg font-extrabold text-[#F3D77D]">
                        ق
                    </div>
                    <div className="min-w-0">
                        <h1 className="truncate text-lg font-extrabold text-[#F6F1E6] sm:text-xl">استوديو ريلز سفيان قرآن</h1>
                        <p className="truncate text-[11px] text-[#A7B9B2]">
                            {projectName} • {savedAt ? `محفوظ ${savedAt}` : 'بيتحفظ تلقائي'}
                        </p>
                    </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2.5 py-1 text-[10px] font-bold text-[#F3D77D]">
                        {aspect === 'portrait' ? '9:16' : aspect === 'square' ? '1:1' : '16:9'} • {fmtTime(duration)}
                    </span>
                    <a href="./landing/" className="text-[10px] text-[#A7B9B2] underline decoration-[#D4AF37]/40 underline-offset-2 hover:text-[#F3D77D]">
                        عن الاستوديو
                    </a>
                </div>
            </header>

            <div className="grid gap-4 lg:grid-cols-12">
                <div className={clean ? 'lg:col-span-12' : 'lg:col-span-5'}>
                    <PreviewColumn
                        canvasRef={canvasRef}
                        layout={layout}
                        duration={duration}
                        isPlaying={isPlaying}
                        onTogglePlay={togglePlay}
                        onRestart={restart}
                        clean={clean}
                        onToggleClean={() => setClean((value) => !value)}
                    />
                </div>

                {clean ? null : (
                    <div className="lg:col-span-7">
                        <ControlPanel
                            projectName={projectName}
                            onProjectName={setProjectName}
                            onExportProject={exportProjectFile}
                            onImportProject={importProjectFile}
                            onStartFresh={startFresh}
                            onShare={shareProject}
                            library={library}
                            onSaveToLibrary={saveToLibrary}
                            onOpenFromLibrary={openFromLibrary}
                            onDeleteFromLibrary={removeFromLibrary}
                            onTemplate={applyTemplate}
                            notice={notice}
                            texts={texts}
                            onTexts={setTexts}
                            aspect={aspect}
                            onAspect={setAspect}
                            theme={theme}
                            onTheme={setTheme}
                            shape={shape}
                            onShape={setShape}
                            anims={anims}
                            onAnims={setAnims}
                            viz={viz}
                            onViz={setViz}
                            duration={duration}
                            onDuration={applyManualDuration}
                            photoName={photoName}
                            onPhoto={handlePhoto}
                            onResetPhoto={resetPhoto}
                            audioName={audioName}
                            audioError={audioError}
                            onAudio={handleAudio}
                            onClearAudio={clearAudio}
                            onMatchAudio={matchAudio}
                            photo={photo}
                            photoAdjust={photoAdjust}
                            onPhotoAdjust={setPhotoAdjust}
                            titleFont={titleFont}
                            onTitleFont={setTitleFont}
                            background={background}
                            colors={colors}
                            onColors={setColors}
                            onResetColors={resetColors}
                            onBackground={setBackground}
                            transition={transition}
                            onTransition={setTransition}
                            sceneCount={scenes?.length ?? 1}
                            exportSettings={exportSettings}
                            onExportSettings={setExportSettings}
                            capabilities={capabilities}
                            aiKey={aiKey}
                            onAiKey={changeAiKey}
                            aiBusy={aiBusy}
                            aiError={aiError}
                            aiResult={aiResult}
                            onReadAudioWithAi={readAudioWithAi}
                            onApplyAi={applyAiReading}
                            analysis={analysis}
                            trimSilence={trimSilence}
                            onTrimSilence={applyTrimSilence}
                            matchLabel={audioName ? 'مطابقة مدة الفيديو مع الصوت' : null}
                            exporter={exporter}
                        />
                    </div>
                )}
            </div>

            <audio ref={audioRef} className="hidden" preload="auto" />
        </div>
    );
}

/** Kept next to the defaults so a new animation name fails to type-check here. */
export const ANIM_NAMES: AnimName[] = ['fade', 'slideUp', 'slideDown', 'zoom', 'pulse', 'typewriter', 'none'];
