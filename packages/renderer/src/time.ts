/** 00:30 */
export function fmtTime(sec: number): string {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rest = s % 60;
    return `${m < 10 ? '0' : ''}${m}:${rest < 10 ? '0' : ''}${rest}`;
}

/** 30 ثانية / 1.5 د — the duration readout under the slider. */
export function fmtDuration(sec: number): string {
    return sec >= 60 ? `${fmtTime(sec)} (${Math.round((sec / 60) * 10) / 10} د)` : `${fmtTime(sec)} (${sec} ثانية)`;
}
