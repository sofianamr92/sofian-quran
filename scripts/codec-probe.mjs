#!/usr/bin/env node
/** Reports which WebCodecs encoders the current browser can actually use. */
import { spawn } from 'node:child_process';

const port = Number(process.argv[2] ?? 9334);
const pageUrl = process.argv[3] ?? 'http://127.0.0.1:8099/index.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(
    'google-chrome-stable',
    ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${port}`, 'about:blank'],
    { stdio: 'ignore' },
);

async function debuggerUrl() {
    for (let i = 0; i < 60; i++) {
        try {
            const res = await fetch(`http://127.0.0.1:${port}/json/list`);
            const list = await res.json();
            const page = list.find((t) => t.type === 'page');
            if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
        } catch {
            /* starting */
        }
        await sleep(250);
    }
    throw new Error('no chrome target');
}

const socket = new WebSocket(await debuggerUrl());
await new Promise((r) => socket.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
socket.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    const fn = pending.get(msg.id);
    if (fn) {
        pending.delete(msg.id);
        fn(msg);
    }
});
const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
        const mid = ++id;
        pending.set(mid, (m) => (m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result)));
        socket.send(JSON.stringify({ id: mid, method, params }));
    });

await send('Page.enable');
await send('Page.navigate', { url: pageUrl });
await sleep(2500);

const expression = `(async () => {
    const out = {};
    out.video = {};
    for (const codec of ['avc1.42001f', 'avc1.4d001f', 'vp09.00.10.08', 'av01.0.04M.08']) {
        try {
            const r = await VideoEncoder.isConfigSupported({ codec, width: 720, height: 1280, bitrate: 5000000, framerate: 30 });
            out.video[codec] = !!r.supported;
        } catch (e) { out.video[codec] = 'err: ' + e.message; }
    }
    out.audio = {};
    for (const codec of ['mp4a.40.2', 'opus', 'flac']) {
        try {
            const r = await AudioEncoder.isConfigSupported({ codec, sampleRate: 44100, numberOfChannels: 1, bitrate: 160000 });
            out.audio[codec] = !!r.supported;
        } catch (e) { out.audio[codec] = 'err: ' + e.message; }
    }
    out.hasVideoEncoder = typeof VideoEncoder !== 'undefined';
    out.hasAudioEncoder = typeof AudioEncoder !== 'undefined';
    return out;
})()`;

const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
console.log(JSON.stringify(result.result.value ?? result.exceptionDetails, null, 2));
chrome.kill('SIGKILL');
process.exit(0);
