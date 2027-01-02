import { useEffect, useRef } from 'react';
import { createParticles, getLayout, renderFrame } from '@sofian/renderer';
import type { RenderState } from '@sofian/renderer';
import type { Template } from '../lib/templates';

interface Props {
    template: Template;
    photo: HTMLImageElement | null;
    active: boolean;
    onClick: () => void;
}

/**
 * A real frame of the template, drawn by the same renderer that exports the
 * video — so the gallery shows what the user will actually get.
 */
export function TemplateCard({ template, photo, active, onClick }: Props) {
    const ref = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
        const canvas = ref.current;
        if (!canvas) return;
        const layout = getLayout(template.aspect);
        const width = template.aspect === 'portrait' ? 132 : template.aspect === 'square' ? 170 : 234;
        const scale = width / layout.width;
        const height = Math.round(layout.height * scale);
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;
        ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);

        const state: RenderState = {
            layout,
            theme: template.theme,
            shape: template.shape,
            texts: template.texts,
            anims: template.anims,
            viz: template.viz,
            duration: Math.max(6, template.duration),
            photo,
            levels: null,
            particles: createParticles(28, layout.width, layout.height),
            advanceParticles: false,
            showProgress: true,
            background: 'ornament',
            titleFont: 'amiri',
        };
        renderFrame(ctx, state, Math.min(3.4, state.duration / 3));
    }, [template, photo]);

    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={active}
            className={`flex flex-col items-center gap-1 rounded-xl border p-1.5 transition ${
                active ? 'border-[#D4AF37] bg-[#16493E]' : 'border-white/10 bg-[#071310] hover:border-[#D4AF37]/60'
            }`}
        >
            <canvas ref={ref} className="rounded-lg" aria-hidden />
            <span className="w-full truncate text-center text-[10px] font-bold text-[#F3D77D]">{template.name}</span>
            <span className="w-full truncate text-center text-[9px] text-[#A7B9B2]">{template.note}</span>
        </button>
    );
}
