#!/usr/bin/env node
/**
 * Project file round-trip: save a project to a .quran.json file, start a fresh
 * project, then open the saved file and check everything came back.
 *
 *   node scripts/project-roundtrip.mjs http://127.0.0.1:8099/index.html
 */
import { spawn } from 'node:child_process';

const pageUrl = process.argv[2] ?? 'http://127.0.0.1:8099/index.html';
const port = Number(process.argv[3] ?? 9360);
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

function check(label, actual, expected) {
    const ok = actual === expected;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${label}: ${JSON.stringify(actual)}${ok ? '' : ` (expected ${JSON.stringify(expected)})`}`);
    return ok;
}

await send('Page.enable');
await send('Page.navigate', { url: pageUrl });
await sleep(3000);

let failures = 0;

// 1. Name the project and change a setting.
await evaluate(`(() => {
    const input = document.querySelector('input[aria-label="اسم المشروع"]');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, 'اختبار الحفظ');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const surah = [...document.querySelectorAll('input.text-input')].find((i) => i.value.includes('الرحمن'));
    setter.call(surah, 'سورة القلم');
    surah.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
})()`);
await sleep(400);

// 2. Capture the file the save button produces.
await evaluate(`(() => {
    window.__files = [];
    const original = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob) => {
        if (blob.type === 'application/json') blob.text().then((t) => window.__files.push(t));
        return original(blob);
    };
    return true;
})()`);
await evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('حفظ ملف'));
    button?.click();
    return !!button;
})()`);
await sleep(1200);

const savedJson = await evaluate(`window.__files[0] ?? ''`);
if (!savedJson) {
    console.log('FAIL save: no project file produced');
    failures += 1;
} else {
    const parsed = JSON.parse(savedJson);
    failures += check('saved name', parsed.settings.name, 'اختبار الحفظ') ? 0 : 1;
    failures += check('saved surah', parsed.settings.texts.surah, 'سورة القلم') ? 0 : 1;
    failures += check('has media block', typeof parsed.media, 'object') ? 0 : 1;
}

// 3. Start fresh, then open the saved file.
await evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'جديد');
    button?.click();
    return !!button;
})()`);
await sleep(600);
const afterFresh = await evaluate(`document.querySelector('input[aria-label="اسم المشروع"]').value`);
failures += check('fresh resets the name', afterFresh, 'ريل جديد') ? 0 : 1;

await evaluate(`(async () => {
    const json = window.__files[0];
    const file = new File([json], 'project.quran.json', { type: 'application/json' });
    const input = document.querySelector('input[accept="application/json,.json"]');
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
})()`);
await sleep(1200);

const afterImportName = await evaluate(`document.querySelector('input[aria-label="اسم المشروع"]').value`);
const afterImportSurah = await evaluate(`[...document.querySelectorAll('input.text-input')].map((i) => i.value).find((v) => v.includes('القلم')) ?? ''`);
failures += check('import restores the name', afterImportName, 'اختبار الحفظ') ? 0 : 1;
failures += check('import restores the surah', afterImportSurah, 'سورة القلم') ? 0 : 1;

console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`);
chrome.kill('SIGKILL');
process.exit(failures === 0 ? 0 : 1);
