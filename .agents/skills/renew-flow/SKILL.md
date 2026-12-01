---
name: renew-flow
description: How the extension renews the VTC Timetable website's VTC login - VTC's ADFS student sign-in with the app's client ID and plain PKCE, catching the vtchk://oauth redirect, loginMobileADFS, POST /api/vtc-token, the Manifest V3 service-worker state machine and renewal timing - plus the planned Moodle token renewal. Use for any change to the sign-in, the token exchange, what goes to the site, renewal timing, or the Moodle work.
---

# Renew flow (recode-vtc-extension)

Everything here lives in `extension/background.js`. The sign-in copies the VTC@Recode app (`object Adfs` and
`loginWithAdfsCode` in recode-vtc-hk's `android/app/src/main/java/hk/edu/vtc/recode/data/VtcApi.kt`). When the
app changes how it signs in, change this too.

## 1. VTC sign-in

`GET https://fs.vtc.edu.hk/adfs/oauth2/authorize` with:

| Parameter | Value |
|---|---|
| `response_type` | `code` |
| `client_id` | `58c891ad-36e4-4459-a323-0f65a87d0127` (students; staff use `login.vtc.edu.hk` and another ID, not supported) |
| `redirect_uri` | `vtchk://oauth` (the only redirect VTC accepts for this client) |
| `code_challenge` | the verifier itself: the app uses the **plain** method, and so must this |
| `scope` | `openid` |
| `response_mode` | `query` |

The verifier is 43 random characters from `[A-Za-z0-9]`, made fresh for every sign-in.

`chrome.identity.launchWebAuthFlow` can't be used: it needs a `https://<id>.chromiumapp.org/` redirect, and VTC
only allows `vtchk://oauth`. So the sign-in runs in an ordinary tab:
- **Renew now** opens it in front;
- **background renewal** opens it with `active: false`.

## 2. Catching the redirect

VTC answers a finished sign-in with a redirect to `vtchk://oauth?code=…`. The browser can't open that address,
but the extension sees it two ways, and both call `finishRenewal(tabId, url)`:

- `webRequest.onBeforeRedirect`, filtered to `https://fs.vtc.edu.hk/*` main frames, reads `details.redirectUrl`;
- `tabs.onUpdated` catches `change.url` if the redirect arrives some other way.

`finishRenewal` claims the pending tab first (removes `pending` from session storage), so the second listener
does nothing. It then closes the tab, so Chrome's "open external app" prompt never stays up. An `error` parameter
or a missing `code` ends as `signin_failed`.

## 3. Token exchange

`POST https://mobile.vtc.edu.hk/api?cmd=loginMobileADFS`, form-encoded:

| Field | Value |
|---|---|
| `deviceID` | an upper-case UUID kept per browser (`storage.local` `deviceId`). Never the token. |
| `userType` | `3` (full-time student) |
| `authorizationCode` | the `code` |
| `codeVerifier` | the verifier |

Success is `{ isSuccess: true, payload: { token } }`. Anything else is `vtc_rejected`; a network failure is
`vtc_unreachable`.

**Open question:** each renewal is a new VTC login. If VTC allows one device per student, this may sign the
student out of VTC@HK on their phone. The apps' Keep Website Signed In avoids it by sending the phone's own
token. Ask the owner what their test showed before changing renewal timing.

## 4. Sending it to the site

`POST <site>/api/vtc-token` with `Authorization: Bearer vtct_…`, `Content-Type: text/plain`, and the bare token as
the body. The site checks it with VTC (`checkAccessToken`) and refuses another student's token. Read
vtc-timetable's `src/app/api/vtc-token/route.ts` before relying on a status:

| Status | Reason shown |
|---|---|
| 200 `{"status":"updated"}` | success: the site syncs on the student's next visit |
| 400 `invalid_url`, 422 `invalid_vtc_token` | `vtc_rejected` |
| 401 | `bad_key` |
| 409 `student_mismatch` | `student_mismatch` |
| other / network | `site_unavailable` / `site_unreachable` |

The site's origin must be granted first (`chrome.permissions.contains`); if not, the reason is `site_permission`.

## 5. State and timing (Manifest V3)

The service worker can stop at any idle moment, so all state is in storage and every listener is registered at
the top level.

- **`storage.session` `pending`:** `{ tabId, verifier, interactive }`. There's at most one at a time. It's cleared when the
  redirect is claimed, the tab is closed (`cancelled`), or the silent timeout fires.
- **`storage.local` `status`:** `{ state: "ok" | "working" | "signin" | "error", reason, at }`. It drives the popup and the badge
  (red `!` for `error` and `signin`).
- **`renew` alarm:** every `RENEW_EVERY_HOURS` (12), only while auto-renew is on and the key and site are set. It's created
  only if missing, so a browser restart doesn't push it back.
- **`silent-timeout` alarm:** 30 s after a background renewal starts (the alarm minimum). If the tab is still pending,
  VTC is showing its sign-in form, so the tab closes and the state becomes `signin`.
- **Renew now while a background renewal is pending:** makes it interactive and brings its tab to the front,
  instead of starting a second sign-in.

## 6. Planned: Moodle token renewal

Don't start this until the VTC flow is confirmed with a real account (see AGENTS.md "Status and next steps").

- **VTC's rule:** Moodle's app re-authentication is 2 hours (`autologout` mode 2, 7200 s; vtc-timetable
  `src/lib/moodle-reauth.ts`). The site stops using a token once `reauthAfter` passes. Renewal must stay inside
  that rule: get a new token only while the browser's own Moodle session is alive, and never store a password.
- **The link:** Moodle's `https://<site>/admin/tool/mobile/launch.php?service=moodle_mobile_app&passport=<p>&urlscheme=moodlemobile`
  redirects to `moodlemobile://token=<base64>`. The base64 decodes to `md5("https://" + site + passport):::token[:::privatetoken]`
  (`src/lib/moodle-launch.ts`). The site verifies the signature against the passport it issued and keeps only the
  token, so the extension must post the whole link and must not decode or keep it.
- **Site work first:** two `vtct_`-authorised endpoints, `POST /api/moodle/link/start` (wraps `beginMoodleLink`) and
  `POST /api/moodle/link` (wraps `linkMoodleAccount`). vtc-timetable's AGENTS.md "API sync rule" applies to both.
- **Extension work:**
  - add the Moodle host (`moodleNNNN.vtc.edu.hk`) to permissions;
  - catch `moodlemobile://` the way `vtchk://` is caught;
  - add a second status line to the popup;
  - add the copy in both locales.
