import type { Aspect, BackgroundName, Palette, PhotoAdjust, SceneAnims, SceneTexts, ShapeName, ThemeName, TitleFont, TransitionName, VizStyle } from '@sofian/renderer';

/** What travels in a share link: the look, not the media. */
export interface SharedProject {
    v: 1;
    name: string;
    aspect: Aspect;
    theme: ThemeName;
    shape: ShapeName;
    viz: VizStyle;
    titleFont: TitleFont;
    background: BackgroundName;
    transition: TransitionName;
    duration: number;
    texts: SceneTexts;
    anims: SceneAnims;
    photoAdjust: PhotoAdjust;
    colors?: Partial<Palette>;
}

function toBase64Url(text: string): string {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): string {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
}

export function encodeShare(project: SharedProject): string {
    return toBase64Url(JSON.stringify(project));
}

export function decodeShare(value: string): SharedProject | null {
    try {
        const parsed = JSON.parse(fromBase64Url(value)) as SharedProject;
        return parsed && parsed.v === 1 ? parsed : null;
    } catch {
        return null;
    }
}

/** Reads `#p=...` from the current URL, if there is one. */
export function readShareFromUrl(): SharedProject | null {
    const hash = window.location.hash;
    if (!hash.startsWith('#p=')) return null;
    return decodeShare(hash.slice(3));
}

export function buildShareUrl(project: SharedProject): string {
    const { origin, pathname } = window.location;
    return `${origin}${pathname}#p=${encodeShare(project)}`;
}
