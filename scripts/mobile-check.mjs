#!/usr/bin/env node
/**
 * Mobile layout check at a real phone size (390x844, DPR 2):
 * horizontal overflow, clipped controls, autosave round-trip, screenshot.
 *
 *   node scripts/mobile-check.mjs http://127.0.0.1:8099/index.html /downloads/shot.png
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const pageUrl = process.argv[2] ?? 'http://127.0.0.1:8099/index.html';
const shotPath = process.argv[3] ?? '';
const port = Number(process.argv[4] ?? 9350);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const chrome = spawn(
    'google-chrome-stable',
    ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${port}`, 'about:blank'],
    { stdio: 'ignore' },
);

async function debuggerUrl() {
    for (let i = 0; i < 60; i++) {
        try {
            const response = await fetch(`http://127.0.0.1:${port}/json/list`);
            const targets = await response.json();
            const page = targets.find((target) => target.type === 'page');
            if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
        } catch {
            /* starting */
        }
        await sleep(250);
    }
    throw new Error('no chrome target');
}

const socket = new WebSocket(await debuggerUrl());
await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));
let id = 0;
const pending = new Map();
socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    const resolver = pending.get(message.id);
    if (resolver) {
        pending.delete(message.id);
        resolver(message);
    }
});
const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
        const requestId = ++id;
        pending.set(requestId, (message) =>
            message.error ? reject(new Error(JSON.stringify(message.error))) : resolve(message.result),
        );
        socket.send(JSON.stringify({ id: requestId, method, params }));
    });

async function evaluate(expression) {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
}

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
});
await send('Page.navigate', { url: pageUrl });
await sleep(3500);

const layout = await evaluate(`(() => {
    const doc = document.scrollingElement;
    const vw = window.innerWidth;
    const offenders = [];
    for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.right > vw + 1 || r.left < -1) {
            offenders.push({ tag: el.tagName, cls: (el.className || '').toString().slice(0, 60), left: Math.round(r.left), right: Math.round(r.right) });
        }
    }
    const small = [...document.querySelectorAll('button, label[for], input[type=range]')]
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.height > 0 && r.height < 36)
        .map(({ el, r }) => ({ text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24), h: Math.round(r.height) }));
    return {
        viewport: vw,
        scrollWidth: doc.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth,
        horizontalOverflow: doc.scrollWidth > vw + 1,
        offenders: offenders.slice(0, 8),
        smallTargets: small.slice(0, 8),
    };
})()`);
console.log('layout:', JSON.stringify(layout, null, 2));

// Autosave round-trip: edit the surah name, wait for the debounce, reload.
await evaluate(`(() => {
    const input = [...document.querySelectorAll('input.text-input')].find((i) => i.value.includes('الرحمن'));
    if (!input) return 'no surah input';
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, 'سورة الملك');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return 'typed';
})()`);
await sleep(2000);
await send('Page.reload');
await sleep(3500);
const restored = await evaluate(`(() => {
    const input = [...document.querySelectorAll('input.text-input')].find((i) => i.value.includes('سورة'));
    return input ? input.value : 'missing';
})()`);
console.log('after reload, surah field =', restored);

if (shotPath) {
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    writeFileSync(shotPath, Buffer.from(shot.data, 'base64'));
    console.log('screenshot', shotPath);
}

chrome.kill('SIGKILL');
process.exit(0);
