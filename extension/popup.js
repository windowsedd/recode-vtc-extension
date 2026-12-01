/* global chrome */
import { t, translatePage } from "./i18n.js";
import { isApiKey, readSettings, readStatus, siteOrigin } from "./settings.js";

const statusLine = document.getElementById("status");
const whenLine = document.getElementById("when");
const renewButton = document.getElementById("renew");

function describe(status) {
	if (!status) return { text: t("statusNever"), tone: "" };
	if (status.state === "ok") return { text: t("statusOk"), tone: "status-ok" };
	if (status.state === "working") return { text: t("statusWorking"), tone: "" };
	if (status.state === "signin") return { text: t("statusSignin"), tone: "status-error" };
	return { text: t(`reason_${status.reason}`), tone: "status-error" };
}

async function render() {
	const [{ apiKey, site }, status] = await Promise.all([readSettings(), readStatus()]);
	const ready = isApiKey(apiKey) && siteOrigin(site) !== null;
	const { text, tone } = ready ? describe(status) : { text: t("reason_not_set_up"), tone: "" };
	statusLine.textContent = text;
	statusLine.className = tone;
	whenLine.textContent =
		ready && status?.at
			? t("lastTried", [new Date(status.at).toLocaleString(chrome.i18n.getUILanguage(), { dateStyle: "medium", timeStyle: "short" })])
			: "";
	renewButton.disabled = !ready || status?.state === "working";
}

renewButton.addEventListener("click", () => {
	renewButton.disabled = true;
	void chrome.runtime.sendMessage({ type: "renew" });
});
document.getElementById("settings").addEventListener("click", () => void chrome.runtime.openOptionsPage());
chrome.storage.onChanged.addListener(() => void render());

translatePage();
void render();
