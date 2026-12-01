---
name: extension-validation
description: Validate a change to the recode-vtc-extension browser extension before calling it done - oxlint, JSON and locale-key checks, the headless Chromium load check (scripts/check-extension.mjs), and the real-account checks only the owner can do. Use before finishing any change and when writing a PR's validation notes.
---

# Extension validation (recode-vtc-extension)

"Validated" means you ran the commands below and read their output. If a step couldn't run, say which one and
why, in the reply and in the PR. A renewal only "works" once it has run against VTC with a real account, which
an agent can't do: list those checks for the owner instead.

Run everything from the repository root.

## 1. Lint

```sh
bunx oxlint extension
```

No output and exit 0 means clean. The files declare `/* global chrome */`; keep that in any new script.

## 2. JSON and locale keys

```sh
python3 -c "import json; [json.load(open(p)) for p in ['extension/manifest.json','extension/_locales/en/messages.json','extension/_locales/zh_TW/messages.json']]; print('json ok')"
python3 -c "import json; a=json.load(open('extension/_locales/en/messages.json')); b=json.load(open('extension/_locales/zh_TW/messages.json')); print('keys match' if a.keys()==b.keys() else sorted(a.keys()^b.keys()))"
```

Also check the code only uses keys that exist. Look for `t("…")`, `data-i18n="…"` and the `reason_<code>` keys
built from `setStatus` reasons in `background.js`.

## 3. Load check in headless Chromium

```sh
bun .agents/skills/extension-validation/scripts/check-extension.mjs
LANG_UI=zh-TW bun .agents/skills/extension-validation/scripts/check-extension.mjs
```

The script:
- loads `extension/` unpacked;
- waits for `background.js` to start;
- opens `popup.html` and `options.html`, and fails if any `data-i18n` element shows its key instead of a message, or if the popup's status line is empty.

It prints each page's text, so read it for wrong or missing copy.

- Chromium comes from Playwright's cache (`~/.cache/ms-playwright/chromium-*`) or `/usr/bin`; set `CHROME=` to pick one.
- Startup can take 15 s or more on a machine without D-Bus; the script waits up to a minute.
- It passes `--no-sandbox`: only the extension's own pages load, and many Linux setups have no usable sandbox for an unprivileged user.

This proves that the extension loads, its imports resolve and the pages render. It does **not** test the
sign-in: that needs VTC and a real account.

## 4. Real-account checks

An agent has a browser with this extension and no phone or phone app (see AGENTS.md "Agent environment").

- **In the browser:** checks 1, 2, 3 and 5 can run there once the browser is signed in to VTC. The sign-in and
  the API key follow AGENTS.md "Signing in and the API key". The owner takes control of the browser and types
  them, or uses a credential store the model never sees; the chat is a last resort. The owner approves
  Microsoft Authenticator on their phone.
- **Owner only:** check 4 needs the phone.

List the ones the change touches in the PR, and say which actually ran:

1. **Renew now:** sign in on the VTC page. The tab closes by itself and the popup says "VTC login sent…".
   The website then syncs on the next visit.
2. **Silent renewal:** press Renew now again while still signed in to VTC. It finishes without a form.
3. **Signed out of VTC:** sign out of VTC in the browser, then wait for the 12-hour alarm or call
   `chrome.alarms.create("renew", {when: Date.now(), periodInMinutes: 720})` from the service worker's console (keep `periodInMinutes`, or the 12-hour schedule is lost). The tab closes after
   about 30 s and the icon shows a red `!`.
4. **Phone session (owner only):** after a renewal, does the VTC@HK app on the phone still work? (Open
   question; see the `renew-flow` skill.)
5. **Wrong key or site:** a revoked API key gives "The website didn't accept your API key…". A wrong address
   gives "Couldn't reach the website…".

Load the extension through `chrome://extensions` → Developer mode → Load unpacked → `extension/`. After
editing, press the reload icon on its card. The service worker's console is under "Inspect views".
