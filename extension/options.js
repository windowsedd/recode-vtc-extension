/* global chrome */
import { t, translatePage } from "./i18n.js";
import { DEFAULT_SITE, isApiKey, readSettings, siteOrigin } from "./settings.js";

const form = document.getElementById("form");
const siteInput = document.getElementById("site");
const keyInput = document.getElementById("key");
const autoInput = document.getElementById("auto");
const keyLink = document.getElementById("key-link");
const message = document.getElementById("message");

function showMessage(key, ok) {
	message.textContent = t(key);
	message.className = ok ? "status-ok" : "status-error";
}

function updateKeyLink() {
	keyLink.href = `${siteOrigin(siteInput.value) ?? DEFAULT_SITE}/api-access`;
}

form.addEventListener("submit", (event) => {
	event.preventDefault();
	const origin = siteOrigin(siteInput.value);
	const apiKey = keyInput.value.trim();
	if (!origin) return showMessage("siteInvalid", false);
	if (!isApiKey(apiKey)) return showMessage("keyInvalid", false);

	// Asked here, inside the click, because Chrome only shows the prompt during a user action.
	void chrome.permissions.request({ origins: [`${origin}/*`] }).then(async (granted) => {
		if (!granted) return showMessage("permissionDenied", false);
		await chrome.storage.local.set({ site: origin, apiKey, auto: autoInput.checked });
		siteInput.value = origin;
		showMessage("saved", true);
	});
});

siteInput.addEventListener("input", updateKeyLink);

translatePage();
void readSettings().then(({ site, apiKey, auto }) => {
	siteInput.value = site;
	keyInput.value = apiKey;
	autoInput.checked = auto;
	updateKeyLink();
});
