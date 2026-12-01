/* global chrome */

export const t = (key, substitutions) => chrome.i18n.getMessage(key, substitutions) || key;

/** Fills every element marked data-i18n with its message, so the pages carry no text of their own. */
export function translatePage() {
	document.documentElement.lang = chrome.i18n.getUILanguage();
	for (const element of document.querySelectorAll("[data-i18n]")) element.textContent = t(element.dataset.i18n);
}
