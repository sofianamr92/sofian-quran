#!/usr/bin/env node
/**
 * End-to-end export check.
 *
 * Loads the built studio in headless Chrome, drops a generated WAV into the
 * audio input, clicks the export button and saves the produced file. Run it
 * with the built app served on a local port:
 *
 *   python3 -m http.server 8099 --directory apps/studio/dist &
 *   node scripts/export-test.mjs http://127.0.0.1:8099/index.html?t=2 /tmp/export.mp4
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const pageUrl = process.argv[2] ?? 'http://127.0.0.1:8099/index.html?t=2';
const outPath = process.argv[3] ?? '/tmp/export.mp4';
const port = Number(process.argv[4] ?? 9333);
const aspect = process.argv[5] ?? 'portrait';
const shotPath = process.argv[6] ?? '';
const skipAudio = process.env.SKIP_AUDIO === '1';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const chrome = spawn(
    'google-chrome-stable',
    [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--mute-audio',
        '--autoplay-policy=no-user-gesture-required',
        `--remote-debugging-port=${port}`,
        '--window-size=1400,1000',
        'about:blank',
    ],
    { stdio: 'ignore' },
);

async function debuggerUrl() {
    for (let attempt = 0; attempt < 60; attempt++) {
        try {
            const response = await fetch(`http://127.0.0.1:${port}/json/list`);
            const targets = await response.json();
            const page = targets.find((target) => target.type === 'page');
            if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
        } catch {
            // chrome is still starting
        }
        await sleep(250);
    }
    throw new Error('chrome did not expose a debugging target');
}

const socket = new WebSocket(await debuggerUrl());
await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));

let nextId = 0;
const pending = new Map();
socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    const resolver = pending.get(message.id);
    if (resolver) {
        pending.delete(message.id);
        resolver(message);
    }
});

function send(method, params = {}) {
    const id = ++nextId;
    return new Promise((resolve, reject) => {
        pending.set(id, (message) =>
            message.error ? reject(new Error(JSON.stringify(message.error))) : resolve(message.result),
        );
        socket.send(JSON.stringify({ id, method, params }));
    });
}

async function evaluate(expression) {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) {
        const detail = result.exceptionDetails.exception?.description ?? result.exceptionDetails.text;
        throw new Error(detail);
    }
    return result.result.value;
}

function finish(code) {
    try {
        chrome.kill('SIGKILL');
    } catch {
        // already gone
    }
    process.exit(code);
}

try {
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url: pageUrl });
    await sleep(3000);

    const audio = skipAudio ? 'ok' : await evaluate(`(async () => {
        const response = await fetch('/demo.wav');
        const blob = await response.blob();
        const file = new File([blob], 'demo.wav', { type: 'audio/wav' });
        const input = document.querySelector('input[accept="audio/*"]');
        if (!input) return 'no audio input';
        const transfer = new DataTransfer();
        transfer.items.add(file);
        input.files = transfer.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
        return 'ok';
    })()`);
    if (audio !== 'ok') throw new Error(audio);

    // Hook after the audio loads, and keep only video blobs, so the reciter's
    // object URL never gets mistaken for the export.
    const hooked = await evaluate(`(() => {
        window.__blobs = [];
        const original = URL.createObjectURL.bind(URL);
        URL.createObjectURL = (blob) => {
            if (typeof blob.type === 'string' && blob.type.startsWith('video/')) window.__blobs.push(blob);
            return original(blob);
        };
        return true;
    })()`);
    if (!hooked) throw new Error('could not hook createObjectURL');

    // The decoded buffer sets the video length; wait for the badge to follow it.
    const before = (await evaluate(`document.querySelector('header span')?.textContent ?? ''`)).trim();
    let badge = before;
    for (let attempt = 0; attempt < 40; attempt++) {
        badge = (await evaluate(`document.querySelector('header span')?.textContent ?? ''`)).trim();
        if (badge !== before) break;
        await sleep(250);
    }
    console.log('duration badge:', before, '->', badge);

    if (aspect === 'landscape') {
        const switched = await evaluate(`(() => {
            const chip = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('عرضي 16:9'));
            if (!chip) return 'no landscape chip';
            chip.click();
            return 'switched';
        })()`);
        console.log('aspect:', switched);
        await sleep(1200);
    }

    if (shotPath) {
        const shot = await send('Page.captureScreenshot', { format: 'png' });
        writeFileSync(shotPath, Buffer.from(shot.data, 'base64'));
        console.log('screenshot', shotPath);
    }

    const clicked = await evaluate(`(() => {
        const button = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('تنزيل الفيديو'));
        if (!button) return 'no export button';
        button.click();
        return 'clicked';
    })()`);
    if (clicked !== 'clicked') throw new Error(clicked);

    let note = '';
    for (let attempt = 0; attempt < 240; attempt++) {
        const state = await evaluate(`(() => ({
            blobs: window.__blobs.length,
            note: [...document.querySelectorAll('p')].map((p) => p.textContent ?? '').find((t) => t.includes('تم تنزيل') || t.includes('فشل') || t.includes('webm') || t.includes('مش بيدعم')) ?? '',
            busy: document.body.innerText.includes('بيرندر') || document.body.innerText.includes('جارٍ التسجيل'),
        }))()`);
        note = state.note;
        if (state.blobs > 0 && !state.busy) break;
        if (note.includes('فشل') || note.includes('مش بيدعم')) break;
        await sleep(500);
    }

    const base64 = await evaluate(`(async () => {
        if (!window.__blobs.length) return '';
        const buffer = new Uint8Array(await window.__blobs[0].arrayBuffer());
        let binary = '';
        const chunk = 0x8000;
        for (let i = 0; i < buffer.length; i += chunk) {
            binary += String.fromCharCode.apply(null, buffer.subarray(i, i + chunk));
        }
        return btoa(binary);
    })()`);

    if (!base64) {
        console.error('no file produced; page said:', note);
        finish(1);
    }

    const bytes = Buffer.from(base64, 'base64');
    writeFileSync(outPath, bytes);
    console.log('wrote', outPath, bytes.length, 'bytes');
    console.log('page note:', note);
    const timings = await evaluate('JSON.stringify(window.__exportTimings || null)');
    console.log('timings(ms):', timings);
    finish(0);
} catch (error) {
    console.error('export test failed:', error.message);
    finish(1);
}
