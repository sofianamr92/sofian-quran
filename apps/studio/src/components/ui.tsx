import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { IconComponent } from './icons';

export function SectionTitle({ icon: Icon, children }: { icon: IconComponent; children: ReactNode }) {
    return (
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#F3D77D]">
            <Icon className="h-3.5 w-3.5" aria-hidden />
            <span>{children}</span>
        </div>
    );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div>
            <label className="field-label">{label}</label>
            {children}
        </div>
    );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon?: IconComponent };

export function GoldButton({ icon: Icon, children, className = '', ...rest }: ButtonProps) {
    return (
        <button
            type="button"
            className={`flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-l from-[#E8C55A] to-[#B88A24] py-2.5 text-xs font-bold text-[#0A1E1A] transition hover:brightness-110 disabled:opacity-50 ${className}`}
            {...rest}
        >
            {Icon ? <Icon className="h-4 w-4" aria-hidden /> : null}
            {children}
        </button>
    );
}

export function GhostButton({ icon: Icon, children, className = '', ...rest }: ButtonProps) {
    return (
        <button
            type="button"
            className={`flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/30 bg-[#16342C] py-2.5 text-xs font-bold text-[#F6F1E6] transition hover:bg-[#1E463C] disabled:opacity-50 ${className}`}
            {...rest}
        >
            {Icon ? <Icon className="h-4 w-4" aria-hidden /> : null}
            {children}
        </button>
    );
}

export function OptionChip({
    active,
    onClick,
    children,
    swatch,
}: {
    active: boolean;
    onClick: () => void;
    children: ReactNode;
    swatch?: string;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={active}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[11px] font-bold transition ${
                active
                    ? 'border-[#D4AF37] bg-[#16493E] text-[#F3D77D]'
                    : 'border-[#D4AF37]/20 bg-[#071310] text-[#C8D4CF] hover:border-[#D4AF37]/50'
            }`}
        >
            {swatch ? (
                <span
                    className="h-3 w-3 rounded-full border border-white/20"
                    style={{ background: swatch }}
                    aria-hidden
                />
            ) : null}
            {children}
        </button>
    );
}
