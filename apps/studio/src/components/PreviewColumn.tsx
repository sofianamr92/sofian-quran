import type { RefObject } from 'react';
import {
    MaximizeIcon as Maximize2,
    MinimizeIcon as Minimize2,
    PauseIcon as Pause,
    PlayIcon as Play,
    RotateCcwIcon as RotateCcw,
} from './icons';
import { fmtTime } from '@sofian/renderer';
import type { Layout } from '@sofian/renderer';
import { GhostButton, GoldButton } from './ui';

export interface PreviewColumnProps {
    canvasRef: RefObject<HTMLCanvasElement>;
    layout: Layout;
    duration: number;
    isPlaying: boolean;
    onTogglePlay: () => void;
    onRestart: () => void;
    clean: boolean;
    onToggleClean: () => void;
}

export function PreviewColumn(props: PreviewColumnProps) {
    return (
        <div className="flex flex-col items-center gap-3">
            <div className="flex w-full max-w-[390px] items-center justify-between text-[11px] text-[#A7B9B2]">
                <span className="rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2.5 py-1 font-bold text-[#F3D77D]">
                    {props.layout.aspect === 'portrait' ? '9:16' : props.layout.aspect === 'square' ? '1:1' : '16:9'} •{' '}
                    {fmtTime(props.duration)}
                </span>
                <button
                    type="button"
                    onClick={props.onToggleClean}
                    className="flex min-h-[44px] items-center gap-1 rounded-lg border border-[#D4AF37]/20 px-3 text-[10px] text-[#C8D4CF] hover:border-[#D4AF37]/60"
                >
                    {props.clean ? <Minimize2 className="h-3 w-3" aria-hidden /> : <Maximize2 className="h-3 w-3" aria-hidden />}
                    {props.clean ? 'رجوع للتحكم' : 'معاينة نظيفة'}
                </button>
            </div>

            <div
                className={`reel-canvas-wrap ${
                    props.layout.aspect === 'landscape'
                        ? 'reel-canvas-wrap--wide'
                        : props.layout.aspect === 'square'
                          ? 'reel-canvas-wrap--square'
                          : ''
                }`}
            >
                <canvas
                    ref={props.canvasRef}
                    width={props.layout.width}
                    height={props.layout.height}
                    className="block h-full w-full"
                    aria-label="معاينة الريل"
                />
            </div>

            <div className="grid w-full max-w-[390px] grid-cols-2 gap-2">
                <GoldButton icon={props.isPlaying ? Pause : Play} onClick={props.onTogglePlay}>
                    {props.isPlaying ? 'إيقاف المعاينة' : 'تشغيل المعاينة'}
                </GoldButton>
                <GhostButton icon={RotateCcw} onClick={props.onRestart}>
                    إعادة من البداية
                </GhostButton>
            </div>
        </div>
    );
}
