# recode-vtc-extension

The VTC Timetable browser extension, for Chrome and Edge. The extension itself is in [`extension/`](extension/).

It keeps the [VTC Timetable](https://github.com/windowsedd/vtc-timetable) website's VTC login fresh from Chrome or Edge, without a capture app. It signs in to VTC the way the VTC@HK app does, then sends the VTC token to the student's VTC Timetable account through `POST /api/vtc-token` with their personal API key (`vtct_…`).

Unofficial: not made or endorsed by VTC. It uses VTC's sign-in the same way the VTC@HK app does, for the student's own account only.

Working on it with an AI agent? Start with [`PROMPTS.md`](PROMPTS.md); the agent's rules are in [`AGENTS.md`](AGENTS.md).

This is a first test version: it renews the VTC token only. Moodle comes next, once this has been tried with a real account.

## How it works

1. It opens VTC's student sign-in (`fs.vtc.edu.hk/adfs/oauth2/authorize`) with the app's client ID, the `vtchk://oauth` redirect and a fresh plain PKCE verifier, as the VTC@Recode app does ([windowsedd/recode-vtc-hk](https://github.com/windowsedd/recode-vtc-hk), `Adfs` in `android/.../data/VtcApi.kt`).
2. The student signs in on VTC's own page. The extension has no content scripts and never reads the page or the password.
3. VTC answers with a redirect to `vtchk://oauth?code=…`, which a website can't receive. The extension sees it (`webRequest.onBeforeRedirect`, with `tabs.onUpdated` as a fallback) and closes the tab.
4. It trades the code for a token with `loginMobileADFS` (`userType` 3, a per-browser upper-case `deviceID`) and posts the token to the site, which checks it with VTC and accepts only the student's own account.

**Automatic renewal** (on by default) repeats this every 12 hours in a background tab. While the browser is still signed in to VTC, VTC hands back the code without a form. If VTC shows its sign-in form instead, the extension closes the tab after 30 seconds, puts `!` on its icon and waits for the student to press **Renew now**.

## Install (unpacked)

1. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
2. Choose **Load unpacked** and pick the `extension/` folder of this repository.
3. Open the extension's **Settings**: keep the website address, paste an API key from the site's **API access** page, and press **Save**. Chrome asks to let the extension reach the site.
4. Press **Renew now** in the extension's popup and sign in on the VTC page.

## Privacy

- The API key is kept in `chrome.storage.local` in this browser only.
- The VTC token goes only to VTC and to the configured site. The token, the code and the verifier are never logged or stored; only the pending tab and its verifier sit in session storage until the redirect arrives.
- Permissions: `fs.vtc.edu.hk` (to see the redirect), `mobile.vtc.edu.hk` (to exchange the code), the site's own origin (asked for on Save), `alarms`, `storage`, `tabs` and `webRequest`.

## Not yet known

These need a real sign-in to confirm:

- that VTC's sign-in ends with an HTTP redirect the extension can see (VTC does accept this sign-in URL: it shows its normal sign-in form);
- how long the browser's VTC sign-in lasts, which is how long renewal stays silent;
- whether a new VTC sign-in from the extension signs out the VTC@HK app on the student's phone. Each renewal is a new login with the extension's own device ID; the apps' Keep Website Signed In sends the phone's existing token instead.

## Licence

MIT. See [`LICENSE`](LICENSE).
