import { useEffect, useRef, useState } from 'react';
import { drawFramePath, getThemeStops } from '@sofian/renderer';
import type { PhotoAdjust, ShapeName, ThemeName } from '@sofian/renderer';

interface Props {
    photo: HTMLImageElement | null;
    shape: ShapeName;
    theme: ThemeName;
    adjust: PhotoAdjust;
    onChange: (adjust: PhotoAdjust) => void;
}

const SIZE = 168;

/**
 * Drag the picture inside the frame with a finger, and zoom it. The frame stays
 * put; only the photo moves, which is what fixes a cropped face.
 */
export function PhotoAdjuster({ photo, shape, theme, adjust, onChange }: Props) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const dragRef = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null);
    const [dragging, setDragging] = useState(false);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = SIZE * dpr;
        canvas.height = SIZE * dpr;
        const c = canvas.getContext('2d');
        if (!c) return;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, SIZE, SIZE);

        const stops = getThemeStops(theme);
        const grad = c.createLinearGradient(0, 0, 0, SIZE);
        grad.addColorStop(0, stops[0]);
        grad.addColorStop(1, stops[2]);
        c.fillStyle = grad;
        c.fillRect(0, 0, SIZE, SIZE);

        const pad = 10;
        const fw = SIZE - pad * 2;
        const fh = SIZE - pad * 2;

        c.save();
        c.beginPath();
        drawFramePath(c, shape, pad, pad, fw, fh);
        c.clip();
        if (photo && photo.complete && photo.naturalWidth > 0) {
            const ir = photo.naturalWidth / photo.naturalHeight;
            const fr = fw / fh;
            let dw = fw;
            let dh = fh;
            let dx = pad;
            let dy = pad;
            if (ir > fr) {
                dw = fh * ir;
                dx = pad - (dw - fw) / 2;
            } else {
                dh = fw / ir;
                dy = pad - (dh - fh) / 2;
            }
            const zoom = Math.max(1, adjust.scale);
            const cx = pad + fw / 2;
            const cy = pad + fh / 2;
            c.translate(cx, cy);
            c.scale(zoom, zoom);
            c.translate(-cx, -cy);
            dx += adjust.x * fw;
            dy += adjust.y * fh;
            c.drawImage(photo, dx, dy, dw, dh);
        } else {
            c.fillStyle = '#071310';
            c.fillRect(pad, pad, fw, fh);
        }
        c.restore();

        c.strokeStyle = '#DFB74E';
        c.lineWidth = 1.6;
        c.beginPath();
        drawFramePath(c, shape, pad, pad, fw, fh);
        c.stroke();
    }, [photo, shape, theme, adjust]);

    const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = { x: event.clientX, y: event.clientY, startX: adjust.x, startY: adjust.y };
        setDragging(true);
    };

    const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
        const drag = dragRef.current;
        if (!drag) return;
        const dx = (event.clientX - drag.x) / (SIZE - 20);
        const dy = (event.clientY - drag.y) / (SIZE - 20);
        onChange({
            ...adjust,
            x: Math.max(-0.9, Math.min(0.9, drag.startX + dx)),
            y: Math.max(-0.9, Math.min(0.9, drag.startY + dy)),
        });
    };

    const endDrag = () => {
        dragRef.current = null;
        setDragging(false);
    };

    return (
        <div className="space-y-2">
            <div className="flex items-center gap-3">
                <canvas
                    ref={canvasRef}
                    style={{ width: SIZE, height: SIZE, touchAction: 'none' }}
                    className={`shrink-0 rounded-xl border border-[#D4AF37]/30 ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    aria-label="حرّك الصورة جوه الإطار بإيدك"
                />
                <div className="flex-1 space-y-2">
                    <p className="text-[11px] leading-relaxed text-[#A7B9B2]">
                        اسحب الصورة بإيدك جوه الإطار عشان تظبّط مكان الوش، وزوّم لو محتاج.
                    </p>
                    <label className="block text-[11px] font-bold text-[#F3D77D]">
                        التكبير {adjust.scale.toFixed(2)}×
                        <input
                            type="range"
                            min={1}
                            max={2.5}
                            step={0.05}
                            value={adjust.scale}
                            onChange={(event) => onChange({ ...adjust, scale: Number(event.target.value) })}
                            className="mt-1 w-full accent-[#DFB74E]"
                        />
                    </label>
                    <button
                        type="button"
                        onClick={() => onChange({ x: 0, y: 0, scale: 1 })}
                        className="min-h-[36px] w-full rounded-lg border border-white/10 text-[11px] font-bold text-[#C8D4CF] hover:border-[#DFB74E]/60"
                    >
                        رجّع الصورة في النص
                    </button>
                </div>
            </div>
        </div>
    );
}
