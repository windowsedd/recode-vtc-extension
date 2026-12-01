/* global chrome */
import { RENEW_EVERY_HOURS, readSettings, siteOrigin } from "./settings.js";

/*
 * Renews the VTC login the website syncs with. It runs VTC's own student sign-in the way the
 * VTC@HK app does (same client ID, vtchk://oauth redirect and plain PKCE challenge), catches the
 * redirect a website can't receive, exchanges the code for a token with loginMobileADFS and
 * sends that token to the site's POST /api/vtc-token with the student's API key.
 *
 * The VTC token, the code and the verifier are never logged or kept: only the pending tab and
 * its verifier sit in session storage until the redirect arrives.
 */

const AUTHORIZE_URL = "https://fs.vtc.edu.hk/adfs/oauth2/authorize";
const STUDENT_CLIENT_ID = "58c891ad-36e4-4459-a323-0f65a87d0127";
const REDIRECT_URI = "vtchk://oauth";
const MOBILE_API = "https://mobile.vtc.edu.hk/api";
const RENEW_ALARM = "renew";
// A background renewal gives VTC this long to hand back the code. If it hasn't, VTC is showing
// its sign-in form, so the student has to sign in (alarms can't fire sooner than 30 s).
const SILENT_TIMEOUT_ALARM = "silent-timeout";
const SILENT_TIMEOUT_MINUTES = 0.5;

const VERIFIER_CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

function newVerifier(length = 43) {
	let verifier = "";
	while (verifier.length < length) {
		for (const byte of crypto.getRandomValues(new Uint8Array(length))) {
			// 248 is the largest multiple of 62 below 256, so every character is equally likely.
			if (byte < 248 && verifier.length < length) verifier += VERIFIER_CHARS[byte % VERIFIER_CHARS.length];
		}
	}
	return verifier;
}

function authorizeUrl(verifier) {
	const url = new URL(AUTHORIZE_URL);
	url.search = new URLSearchParams({
		response_type: "code",
		client_id: STUDENT_CLIENT_ID,
		redirect_uri: REDIRECT_URI,
		// The app sends the verifier itself as the challenge (the "plain" method).
		code_challenge: verifier,
		scope: "openid",
		response_mode: "query",
	}).toString();
	return url.toString();
}

/** VTC wants an upper-case UUID per device; this browser keeps one, as the apps do. */
async function deviceId() {
	const { deviceId: saved } = await chrome.storage.local.get({ deviceId: "" });
	if (saved) return saved;
	const created = crypto.randomUUID().toUpperCase();
	await chrome.storage.local.set({ deviceId: created });
	return created;
}

async function setStatus(state, reason) {
	await chrome.storage.local.set({ status: { state, reason: reason ?? null, at: Date.now() } });
	const needsAttention = state === "error" || state === "signin";
	await chrome.action.setBadgeText({ text: needsAttention ? "!" : "" });
	if (needsAttention) await chrome.action.setBadgeBackgroundColor({ color: "#d93025" });
}

async function readPending() {
	const { pending } = await chrome.storage.session.get({ pending: null });
	return pending;
}

async function closeTab(tabId) {
	try {
		await chrome.tabs.remove(tabId);
	} catch {
		// The student already closed it.
	}
}

/** Opens VTC's sign-in. Interactive renewals show the tab; background ones keep it out of the way. */
async function startRenewal({ interactive }) {
	const { apiKey, site } = await readSettings();
	if (!apiKey || !siteOrigin(site)) {
		await setStatus("error", "not_set_up");
		return;
	}

	const pending = await readPending();
	if (pending) {
		if (interactive) {
			// Already waiting: bring that sign-in forward instead of starting another.
			await chrome.storage.session.set({ pending: { ...pending, interactive: true } });
			await chrome.alarms.clear(SILENT_TIMEOUT_ALARM);
			try {
				const tab = await chrome.tabs.update(pending.tabId, { active: true });
				await chrome.windows.update(tab.windowId, { focused: true });
				return;
			} catch {
				await chrome.storage.session.remove("pending");
			}
		} else {
			return;
		}
	}

	const verifier = newVerifier();
	await setStatus("working");
	const tab = await chrome.tabs.create({ url: authorizeUrl(verifier), active: interactive });
	await chrome.storage.session.set({ pending: { tabId: tab.id, verifier, interactive } });
	if (!interactive) await chrome.alarms.create(SILENT_TIMEOUT_ALARM, { delayInMinutes: SILENT_TIMEOUT_MINUTES });
}

async function exchangeCode(code, verifier) {
	const response = await fetch(`${MOBILE_API}?cmd=loginMobileADFS`, {
		method: "POST",
		body: new URLSearchParams({
			deviceID: await deviceId(),
			userType: "3",
			authorizationCode: code,
			codeVerifier: verifier,
		}),
	});
	const json = await response.json();
	const token = json?.isSuccess ? json.payload?.token : null;
	return typeof token === "string" && token ? token : null;
}

const SITE_ERRORS = {
	400: "vtc_rejected",
	401: "bad_key",
	409: "student_mismatch",
	422: "vtc_rejected",
};

async function sendToSite(token) {
	const { site, apiKey } = await readSettings();
	const origin = siteOrigin(site);
	if (!origin) return "not_set_up";
	if (!(await chrome.permissions.contains({ origins: [`${origin}/*`] }))) return "site_permission";
	try {
		const response = await fetch(`${origin}/api/vtc-token`, {
			method: "POST",
			headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "text/plain" },
			body: token,
		});
		if (response.ok) return null;
		return SITE_ERRORS[response.status] ?? "site_unavailable";
	} catch {
		return "site_unreachable";
	}
}

async function finishRenewal(tabId, redirectUrl) {
	const pending = await readPending();
	// Both listeners can see the same redirect; only the first one to claim the tab goes on.
	if (!pending || pending.tabId !== tabId) return;
	await chrome.storage.session.remove("pending");
	await chrome.alarms.clear(SILENT_TIMEOUT_ALARM);
	await closeTab(tabId);

	const params = new URL(redirectUrl).searchParams;
	const code = params.get("code");
	if (!code) {
		await setStatus("error", "signin_failed");
		return;
	}

	let token;
	try {
		token = await exchangeCode(code, pending.verifier);
	} catch {
		await setStatus("error", "vtc_unreachable");
		return;
	}
	if (!token) {
		await setStatus("error", "vtc_rejected");
		return;
	}

	const failure = await sendToSite(token);
	await setStatus(failure ? "error" : "ok", failure);
}

function isRedirect(url) {
	return typeof url === "string" && url.startsWith(REDIRECT_URI);
}

// ADFS answers the sign-in with a 302 to vtchk://oauth?code=…, which the browser can't open.
chrome.webRequest.onBeforeRedirect.addListener(
	(details) => {
		if (isRedirect(details.redirectUrl)) void finishRenewal(details.tabId, details.redirectUrl);
	},
	{ urls: ["https://fs.vtc.edu.hk/*"], types: ["main_frame"] },
);

// In case the redirect reaches the tab some other way (a script or a form), the tab's URL shows it.
chrome.tabs.onUpdated.addListener((tabId, change) => {
	if (isRedirect(change.url)) void finishRenewal(tabId, change.url);
});

chrome.tabs.onRemoved.addListener((tabId) => {
	void (async () => {
		const pending = await readPending();
		if (!pending || pending.tabId !== tabId) return;
		await chrome.storage.session.remove("pending");
		await chrome.alarms.clear(SILENT_TIMEOUT_ALARM);
		await setStatus("error", "cancelled");
	})();
});

chrome.alarms.onAlarm.addListener((alarm) => {
	if (alarm.name === RENEW_ALARM) void startRenewal({ interactive: false });
	if (alarm.name === SILENT_TIMEOUT_ALARM) {
		void (async () => {
			const pending = await readPending();
			if (!pending || pending.interactive) return;
			await chrome.storage.session.remove("pending");
			await closeTab(pending.tabId);
			await setStatus("signin", "signin_needed");
		})();
	}
});

async function scheduleRenewal() {
	const { auto, apiKey, site } = await readSettings();
	if (auto && apiKey && siteOrigin(site)) {
		// Keep a running schedule: re-creating it on every browser start would push it back each time.
		if (!(await chrome.alarms.get(RENEW_ALARM))) {
			await chrome.alarms.create(RENEW_ALARM, { periodInMinutes: RENEW_EVERY_HOURS * 60 });
		}
	} else {
		await chrome.alarms.clear(RENEW_ALARM);
	}
}

chrome.runtime.onInstalled.addListener(() => void scheduleRenewal());
chrome.runtime.onStartup.addListener(() => void scheduleRenewal());
chrome.storage.onChanged.addListener((changes, area) => {
	if (area === "local" && ("auto" in changes || "apiKey" in changes || "site" in changes)) void scheduleRenewal();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
	if (message?.type === "renew") {
		void startRenewal({ interactive: true }).then(() => sendResponse({ started: true }));
		return true;
	}
	return false;
});
