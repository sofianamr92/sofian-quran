/**
 * The studio's icons, drawn inline.
 *
 * They were originally Lucide icons loaded from a CDN. Keeping the thirteen
 * we use as local SVG components removes a dependency, a network request and
 * a whole class of install problems — the shapes are the same stroke style.
 */
import type { SVGProps } from 'react';

export type IconComponent = (props: { className?: string }) => JSX.Element;

function Svg({ children, ...props }: SVGProps<SVGSVGElement>) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            {...props}
        >
            {children}
        </svg>
    );
}

export const TypeIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <path d="M4 7V4h16v3" />
        <path d="M9 20h6" />
        <path d="M12 4v16" />
    </Svg>
);

export const PaletteIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.9 1.7-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H16a5 5 0 0 0 5-5c0-3.9-4-7-9-7Z" />
        <circle cx="7.5" cy="10.5" r="1" />
        <circle cx="11" cy="7" r="1" />
        <circle cx="15.5" cy="8.5" r="1" />
    </Svg>
);

export const TimerIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 1.5" />
        <path d="M9 2h6" />
    </Svg>
);

export const SparklesIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <path d="M12 3.5 13.7 8 18 9.7 13.7 11.4 12 16l-1.7-4.6L6 9.7 10.3 8Z" />
        <path d="M18.5 15.5 19.2 17.3 21 18l-1.8.7-.7 1.8-.7-1.8L16 18l1.8-.7Z" />
    </Svg>
);

export const MusicIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <path d="M9 18V6l11-2v12" />
        <circle cx="6.5" cy="18" r="2.5" />
        <circle cx="17.5" cy="16" r="2.5" />
    </Svg>
);

export const DownloadIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <path d="M12 3v12" />
        <path d="m7 10 5 5 5-5" />
        <path d="M5 21h14" />
    </Svg>
);

export const ImageIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <rect x="3" y="3" width="18" height="18" rx="2.5" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="m21 15-4.5-4.5L5.5 21" />
    </Svg>
);

export const RotateCcwIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <path d="M3 12a9 9 0 1 0 2.6-6.4" />
        <path d="M3 4v5h5" />
    </Svg>
);

export const CloseIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
    </Svg>
);

export const PlayIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <path d="M7 4.5 19 12 7 19.5Z" />
    </Svg>
);

export const PauseIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <path d="M9 5v14" />
        <path d="M15 5v14" />
    </Svg>
);

export const MaximizeIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <path d="M15 3h6v6" />
        <path d="M9 21H3v-6" />
        <path d="m21 3-7 7" />
        <path d="m3 21 7-7" />
    </Svg>
);

export const MinimizeIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <path d="M4 14h6v6" />
        <path d="M20 10h-6V4" />
        <path d="m14 10 7-7" />
        <path d="m3 21 7-7" />
    </Svg>
);

export const FrameIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
        <path d="M2.5 12h19" />
    </Svg>
);

export const SaveIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <path d="M12 3v10" />
        <path d="m8 9 4 4 4-4" />
        <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </Svg>
);

export const OpenIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <path d="M12 15V5" />
        <path d="m8 9 4-4 4 4" />
        <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </Svg>
);

export const PlusIcon: IconComponent = ({ className }) => (
    <Svg className={className}>
        <path d="M12 5v14" />
        <path d="M5 12h14" />
    </Svg>
);
