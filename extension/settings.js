/* global chrome */

export const DEFAULT_SITE = "https://vtc.windowsed.me";
export const RENEW_EVERY_HOURS = 12;

const API_KEY_PATTERN = /^vtct_[A-Za-z0-9_-]{32}$/;

/** What the student set up on the options page. Kept on this computer only (storage.local, not sync). */
export async function readSettings() {
	const { site, apiKey, auto } = await chrome.storage.local.get({ site: DEFAULT_SITE, apiKey: "", auto: true });
	return { site, apiKey, auto };
}

export function isApiKey(value) {
	return API_KEY_PATTERN.test(value);
}

/** The site's origin, or null. Plain http is allowed only for a site running on this computer. */
export function siteOrigin(value) {
	try {
		const url = new URL(value.trim());
		if (url.protocol === "https:" || (url.protocol === "http:" && url.hostname === "localhost")) return url.origin;
	} catch {
		// Not a URL; the caller shows the message.
	}
	return null;
}

/** Last renewal result, shown in the popup: { state: "ok" | "error" | "signin" | "working", reason?, at }. */
export async function readStatus() {
	const { status } = await chrome.storage.local.get({ status: null });
	return status;
}
