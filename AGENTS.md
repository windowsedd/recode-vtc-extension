# recode-vtc-extension Agent Guide

## Scope

These instructions apply to the whole repository. `README.md` says what the extension does and how to install it.

recode-vtc-extension is a Chrome/Edge extension (Manifest V3) that keeps a student's VTC Timetable account signed in to VTC. It runs VTC's own student sign-in in the browser, catches the `vtchk://oauth` redirect a website can't receive, exchanges the code for a VTC token and sends it to the site's `POST /api/vtc-token` with the student's API key.

Two sibling repositories are the reference. Both are **private**: if you can read them, check their code instead of guessing. If you can't, the facts this extension relies on (client ID, redirect, `loginMobileADFS` form, `/api/vtc-token` statuses, the Moodle link format) are copied into the `renew-flow` skill.

- **vtc-timetable**: the website. `src/app/api/vtc-token/route.ts` is the endpoint this extension calls. Moodle linking lives in `src/lib/moodle-link-core.ts`, `src/lib/moodle-launch.ts` and `src/lib/moodle-reauth.ts`.
- **recode-vtc-hk**: the VTC@Recode app. `object Adfs` and `loginWithAdfsCode` in `android/app/src/main/java/hk/edu/vtc/recode/data/VtcApi.kt` are the sign-in this extension copies (client ID, redirect, plain PKCE, `loginMobileADFS` form).

## Status and next steps

Keep this section current: update it in the same change as the work it describes.

**Done (0.1.0, test version):** VTC token renewal.
- **Renew now:** an interactive sign-in from the popup.
- **Background renewal:** every 12 hours (`chrome.alarms`). After 30 s on VTC's sign-in form it gives up and shows a red `!` badge.
- **Settings page:** site address, API key, auto-renew toggle.
- **Languages:** English and Traditional Chinese.

**Checked:**
- In headless Chromium, the extension loads and its worker starts, and the popup and settings render in both languages.
- VTC's sign-in server accepts the sign-in URL and shows its normal Sign In form.

**Not yet confirmed with a real account.** The owner tests in their own Chrome (`PROMPTS.md` › 1): agents
can't, because Muse Browser can't load extensions.
1. That VTC's sign-in ends with an HTTP 302 to `vtchk://oauth?code=…`, which `webRequest.onBeforeRedirect` can see. If it ends with a script or a form, the `tabs.onUpdated` fallback may still catch it; otherwise the catching has to change.
2. How long the browser's VTC sign-in lasts, which is how long background renewal stays silent.
3. Whether each renewal's new VTC login (the extension's own `deviceID`) signs the student out of the VTC@HK app on their phone. If it does, automatic renewal has to be rethought, not just retimed.

**Next, once 1–3 are answered: Moodle token renewal.** VTC sets Moodle's app re-authentication to 2 hours (`moodle-reauth.ts`), and the site stops using a token after that. The plan:
- **Site first** (in vtc-timetable), two endpoints authorised by the `vtct_` key:
  - `POST /api/moodle/link/start` returns `{ launchUrl, passport, site }` from `beginMoodleLink`;
  - `POST /api/moodle/link` takes `{ url, passport, site }` and runs `linkMoodleAccount`.
  
  vtc-timetable's AGENTS.md "API sync rule" applies to both: the API reference in both locales, OpenAPI, the agent prompt and `/llms.txt`.
- **Then the extension:**
  - open `launchUrl` (`https://<site>/admin/tool/mobile/launch.php?…&urlscheme=moodlemobile`) in a tab;
  - catch the redirect to `moodlemobile://token=…` the same way as `vtchk://`;
  - post the whole link with its passport (the site checks the signature `md5("https://" + site + passport)` and keeps only the token);
  - renew within the 2-hour window, only while the browser's Moodle session is alive.
- **Then a "Browser extension" section** on vtc-timetable's Getting your VTC URL page (`tokenDocs`, both locales).

## Agent environment

Agents working here (Muse AI and others) have **a browser with this extension, and nothing else from VTC**.
- **Not available:** the VTC@HK or VTC@Recode phone apps, or a phone.
- **Muse** (Meta's agent) works in **Muse Browser**, a browser Meta runs for it in a cloud VM.
  - It doesn't share the owner's own Chrome sign-ins.
  - The owner can open it from the chat and take control.
  - **It can't load this extension** (checked 2026-12-01): `chrome://extensions` doesn't open, so there's no
    Developer mode or Load unpacked. Don't try again or look for a workaround.
  - So Muse can work on code and docs and review pull requests, but it can't run the extension or the
    real-account checks. Those are the owner's, in their own Chrome (`PROMPTS.md` › 1).
  - **If the agent's browser can't load `extension/`:** stop and say so; don't look for a workaround. The owner then loads it in their own Chrome and runs the steps there. Muse's Chrome extension can drive tabs in its own tab group, but this extension's popup and Settings are the owner's to press.
- Real use is always in the student's own Chrome or Edge. A renewal that works in an agent's VM browser only proves the flow; that browser's VTC session is not the student's.
- **What an agent can check:**
  - the extension loads and renders (`extension-validation`);
  - VTC's sign-in page accepts the sign-in URL;
  - once the browser is signed in to VTC, a Renew now or background renewal runs end to end.
- **Owner-only checks:** anything about the phone, such as whether a renewal signs the VTC@HK app out (open question 3 above). List them in the PR instead of guessing.

### Signing in and the API key

Sign-ins use the owner's own account. When a task needs one, use the first of these that works:

1. **The owner takes control and types.** Muse: the owner opens Muse Browser from the chat and takes control.
   The agent says what to type where (CNA address and password on VTC's sign-in page, the API key in the
   extension's Settings), then waits until the owner hands control back.
2. **The agent's own credential store, if the model never sees it** (Muse's Secure Credentials Store). Ask the
   owner to add the CNA sign-in there; never ask them to paste it into the chat for that.
3. **Last resort, only if the owner says 1 and 2 aren't possible:** the owner gives the details in the chat,
   for that session only. The rules below apply.

- **CNA address and password** (`studentnumber@stu.vtc.edu.hk`):
  - Type them only into a VTC or Microsoft sign-in page: `fs.vtc.edu.hk`, `login.vtc.edu.hk` or `login.microsoftonline.com`. Check the address bar first.
  - On any other domain, stop and tell the owner.
- **Microsoft Authenticator:** tell the owner at once, with the number shown on the page if there is one, then wait for them to approve on their phone. If it times out, ask before trying again; never retry in a loop.
- **API key** (`vtct_…`): type it only into the extension's own Settings page, together with the website address, then press Save and allow the site when Chrome asks.
- **For all of these, however they were given:**
  - Never write them into a file, a commit, a pull request, a log or the console.
  - Never repeat them back.
  - Don't keep them after the task.
  - Never ask for them unless the task needs them right now.
  - Report the domains the sign-in passed through, never full URLs: those can carry codes.

## Layout

- `extension/`: the extension, loaded unpacked. No build step, no dependencies: plain ES modules.
  - `manifest.json`: Manifest V3.
  - `background.js`: the service worker that runs the sign-in.
  - `settings.js`: storage, defaults, validation.
  - `popup.*`: status and Renew now.
  - `options.*`: setup.
  - `i18n.js`: fills `data-i18n` elements.
  - `styles.css`.
  - `_locales/en` and `_locales/zh_TW`: all copy.
- `.agents/skills/`: project skills (`.claude/skills` links here). See [Agent skills](#agent-skills).
- `PROMPTS.md`: ready-to-paste prompts for the current tasks. Keep them in step with "Status and next steps".

## Rules

- **Privacy:** never log, store, or show the VTC token, the authorization code, the PKCE verifier, the API key or the owner's password.
  - Only the pending tab ID and its verifier sit in `chrome.storage.session` until the redirect arrives.
  - The API key stays in `chrome.storage.local`, never `storage.sync`.
  - The token goes only to `mobile.vtc.edu.hk` and the configured site.
- **No content scripts.** The extension never reads VTC's or Moodle's pages, so it never sees a password. Keep it that way.
- **Permissions stay minimal.** VTC hosts are fixed in `host_permissions`. The site's origin is requested at Save (`optional_host_permissions`). Explain any new permission in the PR.
- **Manifest V3 service worker:** it can be stopped whenever it's idle.
  - Register listeners at the top level.
  - Keep state in storage, not in variables.
  - Don't rely on `setTimeout` for anything longer than a moment: use `chrome.alarms` (30 s minimum).
- **Copy:**
  - Every user-visible string goes in both `_locales/en/messages.json` and `_locales/zh_TW/messages.json`, with the same keys.
  - Write plain sentences that say what happened and what to do next, e.g. "Couldn't reach VTC. Check your connection and press Renew now.", not "Error".
  - Chrome has no `zh_HK` locale, so Hong Kong Traditional Chinese goes in `zh_TW`.
- **Student scope.** It uses VTC's student sign-in (`fs.vtc.edu.hk`, `userType` 3), because the site's `/api/vtc-token` serves students.
- **Smallest coherent change.** Match the surrounding code. Comments explain constraints, not what the next line does.

## Validation

Load the `extension-validation` skill before finishing any change. In short:
- lint with oxlint;
- parse every JSON file;
- run the headless Chromium check;
- for sign-in changes, list the real-account checks the owner has to do.

Never claim a renewal works unless it ran against VTC with a real account; say plainly what was and wasn't checked.

## Agent skills

| Load | When |
|---|---|
| `renew-flow` | Any change to the sign-in, the token exchange, what is sent to the site, renewal timing, or the Moodle work. |
| `extension-validation` | Before finishing any change, and when writing a PR's validation notes. |

## Git

- Work on a branch and open a pull request against `main`.
- **Commit subject:** `Area: what changed`, e.g. `Renew: …`, `Popup: …`, `Moodle: …`.
- **PR description:** what was and wasn't validated, and the real-account checks a reviewer should do.
