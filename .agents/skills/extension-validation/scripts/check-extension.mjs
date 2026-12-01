// Loads extension/ in headless Chromium and checks that the service worker starts and the popup and settings
// pages render their text. Run from the repository root:  bun .agents/skills/extension-validation/scripts/check-extension.mjs
// Options: CHROME=/path/to/chrome, LANG_UI=en|zh-TW (default en). Exits 1 on any failure.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";

const extensionDir = resolve("extension");
if (!existsSync(join(extensionDir, "manifest.json"))) {
	console.error("Run this from the repository root (extension/manifest.json not found).");
	process.exit(1);
}

function findChrome() {
	if (process.env.CHROME) return process.env.CHROME;
	const cache = join(homedir(), ".cache", "ms-playwright");
	const builds = existsSync(cache) ? readdirSync(cache).filter((name) => /^chromium-\d+$/.test(name)).toSorted() : [];
	const playwright = builds.length > 0 ? join(cache, builds.at(-1), "chrome-linux", "chrome") : null;
	return [playwright, "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome"].find((path) => path && existsSync(path));
}

// An unpacked extension's ID is the first 16 bytes of SHA-256(absolute path), hex mapped 0-f -> a-p.
const extensionId = Array.from(createHash("sha256").update(extensionDir).digest("hex").slice(0, 32), (digit) =>
	String.fromCharCode(97 + Number.parseInt(digit, 16)),
).join("");

const chrome = findChrome();
if (!chrome) {
	console.error("No Chromium found. Set CHROME=/path/to/chrome.");
	process.exit(1);
}

const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), "ext-check-"));
// --no-sandbox: only this extension's own pages and about:blank are loaded, and many Linux setups have no
// usable Chromium sandbox for an unprivileged user.
const browser = spawn(
	chrome,
	[
		"--headless=new",
		"--no-sandbox",
		"--no-first-run",
		`--user-data-dir=${profile}`,
		`--disable-extensions-except=${extensionDir}`,
		`--load-extension=${extensionDir}`,
		`--remote-debugging-port=${port}`,
		`--lang=${process.env.LANG_UI ?? "en"}`,
		"about:blank",
	],
	{ stdio: "ignore" },
);

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const failures = [];

async function targets() {
	try {
		return await (await fetch(`http://127.0.0.1:${port}/json`)).json();
	} catch {
		return [];
	}
}

async function evaluate(webSocketUrl, expression) {
	const socket = new WebSocket(webSocketUrl);
	await new Promise((ready, fail) => {
		socket.onopen = ready;
		socket.onerror = fail;
	});
	const reply = await new Promise((done) => {
		const timer = setTimeout(() => done({ error: "timed out" }), 10_000);
		socket.onmessage = (event) => {
			const message = JSON.parse(String(event.data));
			if (message.id !== 1) return;
			clearTimeout(timer);
			done(message);
		};
		socket.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } }));
	});
	socket.close();
	return reply.result?.result?.value ?? reply.result?.exceptionDetails?.exception?.description ?? JSON.stringify(reply.error ?? reply);
}

try {
	let worker = null;
	for (let attempt = 0; attempt < 120 && !worker; attempt++) {
		worker = (await targets()).find((target) => target.type === "service_worker" && target.url === `chrome-extension://${extensionId}/background.js`);
		if (!worker) await sleep(500);
	}
	console.log(worker ? "ok   service worker started" : "FAIL service worker never started");
	if (!worker) failures.push("service worker");

	// Every data-i18n element must show its message, not its key (i18n.js falls back to the key when a
	// message is missing), and the popup's status line must not be empty.
	const translated = "[...document.querySelectorAll('[data-i18n]')].every((el) => el.textContent.trim() && el.textContent !== el.dataset.i18n)";
	for (const [page, check] of [
		["popup.html", `${translated} && document.getElementById('status').textContent.trim().length > 0`],
		["options.html", translated],
	]) {
		const response = await fetch(`http://127.0.0.1:${port}/json/new?chrome-extension://${extensionId}/${page}`, { method: "PUT" });
		const target = await response.json();
		// The tab starts on about:blank; evaluating before it reaches the page hits a destroyed context, so retry.
		let result = null;
		for (let attempt = 0; attempt < 10; attempt++) {
			result = await evaluate(
				target.webSocketDebuggerUrl,
				`location.protocol === "chrome-extension:" ? new Promise((done) => setTimeout(done, 1500)).then(() => JSON.stringify({ ok: ${check}, text: document.body.innerText })) : "not loaded"`,
			);
			if (typeof result === "string" && result.startsWith('{"ok"')) break;
			await sleep(500);
		}
		const parsed = typeof result === "string" && result.startsWith('{"ok"') ? JSON.parse(result) : { ok: false, text: String(result) };
		console.log(`${parsed.ok ? "ok  " : "FAIL"} ${page}\n${parsed.text.replace(/^/gm, "       ")}`);
		if (!parsed.ok) failures.push(page);
	}
} finally {
	browser.kill();
	await sleep(300);
	rmSync(profile, { recursive: true, force: true });
}

if (failures.length > 0) {
	console.error(`Failed: ${failures.join(", ")}`);
	process.exit(1);
}
