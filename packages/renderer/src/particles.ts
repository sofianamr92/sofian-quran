import type { Particle } from './types';

export function createParticles(count: number, w: number, h: number): Particle[] {
    return Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 3.4 + 1.0,
        vy: Math.random() * 0.85 + 0.25,
        vx: (Math.random() - 0.5) * 0.35,
        a: Math.random() * 0.6 + 0.2,
    }));
}

/** Floating golden dust: drifts up and wraps around the frame. */
export function advanceParticles(particles: Particle[], w: number, h: number): void {
    for (const p of particles) {
        p.y -= p.vy;
        p.x += p.vx;
        if (p.y < -6) {
            p.y = h + 6;
            p.x = Math.random() * w;
        }
        if (p.x < -6) p.x = w + 6;
        if (p.x > w + 6) p.x = -6;
    }
}
