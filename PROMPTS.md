# Prompts

Copy one of these into an AI agent (Muse AI, Claude Code, Codex…) that has this repository. Agents can't run the
extension (Muse Browser can't load extensions), so the real-account test, **1**, is yours, in your own Chrome. The agent reads `AGENTS.md` and the skills in `.agents/skills/` first; the prompts only
say what to do now.

The agent has no phone. When a task needs your VTC sign-in or your website API key, it follows AGENTS.md
"Signing in and the API key":
1. You take control of its browser (in Muse: open Muse Browser from the chat, take control) and type them yourself.
2. Or you add the sign-in to Muse's Secure Credentials Store.
3. Only if neither works, you give them in the chat for that session.

Either way, you approve Microsoft Authenticator on your phone.

Order: **0** once, then **1** (you, not an agent). **2** only after 1 works.

## 0. Start here

Set up and get your bearings. This changes nothing.

```text
You're joining the project at https://github.com/windowsedd/recode-vtc-extension: an unofficial Chrome/Edge
extension (Manifest V3, plain JavaScript, no build step) that keeps the VTC Timetable website signed in to VTC.

Set up and get your bearings. Don't change any code yet.

1. Clone the repository and read, in this order:
   - AGENTS.md: the rules, "Status and next steps", "Agent environment" and "Signing in and the API key";
   - .agents/skills/renew-flow/SKILL.md;
   - .agents/skills/extension-validation/SKILL.md;
   - PROMPTS.md;
   - README.md.
2. Tell me which browser you're using (Muse Browser, my own Chrome through the Muse extension, or something
   else). Then tell me what your environment can actually do. Answer yes or no for each, and try it rather than
   guessing:
   - run shell commands, bun and python3;
   - launch Chromium headless (the validation script needs it);
   - let me take control of your browser and type into it;
   - load the repository's extension/ folder unpacked (chrome://extensions → Developer mode → Load unpacked);
   - open the extension's popup, its settings page and its service worker console;
   - use a credential store whose contents you never see.
   If you can't load the extension (Muse Browser can't), say so and stop there; don't look for a workaround.
3. Run extension-validation checks 1-3 (oxlint, the JSON and locale-key checks, and the headless load check in
   English and with LANG_UI=zh-TW). Report each result. If one fails, explain why but don't fix it yet.
4. In five bullet points or fewer, tell me:
   - what the extension does now;
   - what is still unconfirmed;
   - what the next task is.
   Then list anything in the docs that's unclear or that you think is wrong.
5. Stop and wait for me.

Rules for this whole project:
- Follow AGENTS.md "Signing in and the API key" exactly. Never print, log or save my password, my API key,
  a VTC token, an authorization code or a PKCE verifier, even when debugging.
- You have no phone and no VTC@HK or VTC@Recode app. Leave anything about the phone to me.
- Work on a branch and open a pull request for every change. Never push to main.
- Say plainly which checks ran and which didn't. Never claim something works unless it ran.
```

## 1. Test VTC renewal (you, in your own Chrome)

Everything else waits on this. It isn't a prompt: Muse Browser can't load extensions, so you run this yourself
in Chrome or Edge. You sign in to VTC on your own computer, so your password never goes to an agent.

1. Download https://github.com/windowsedd/recode-vtc-extension/archive/refs/heads/main.zip and unzip it.
2. Open `chrome://extensions` (or `edge://extensions`), turn on **Developer mode**, choose **Load unpacked** and
   pick the `extension` folder inside the unzipped folder.
3. On the website's **API access** page, create a new API key for this browser. Revoke any key you've pasted
   into an agent's chat.
4. Open the extension's **Settings**, keep `https://vtc.windowsed.me`, paste the key, press **Save** and allow
   the site.
5. Click the extension's icon and press **Renew now**. Sign in on VTC's page and approve Microsoft
   Authenticator.
6. Note:
   - did the VTC tab close by itself?
   - what does the popup say?
7. Press **Renew now** again a minute later: did it finish without asking you to sign in?
8. Open VTC@HK on your phone: are you still signed in?

If the popup stays on "Renewing…" after you've signed in:
1. On `chrome://extensions`, click **service worker** under VTC Timetable.
2. Copy any red errors. They don't contain your token, but check before sharing.
3. Paste them into prompt 1a.

### 1a. Explain a failed renewal

```text
Read AGENTS.md and the renew-flow skill. I tested the extension in my own Chrome (PROMPTS.md › 1). Here's what
happened, and the service worker errors, if any:

<paste what you saw and any errors here>

Work out why the renewal didn't finish, and propose the smallest fix. If it can't be told from this, say what
I should look at next in my browser. Don't ask for my password, API key or any token. On a branch, update
"Status and next steps" in AGENTS.md with the result, and open a pull request with any fix.
```

## 2. Add Moodle renewal

Only after prompt 1 confirmed VTC renewal works.

```text
Read AGENTS.md and the renew-flow skill, especially "Planned: Moodle token renewal".

Goal: the extension also keeps my Moodle token fresh on the VTC Timetable website.

1. The website needs two endpoints first (POST /api/moodle/link/start and POST /api/moodle/link, both
   authorised by the vtct_ API key). They belong in the vtc-timetable repository. If you don't have access to
   it, stop and write the exact request and response each endpoint needs, so I can add them there.
2. Once they exist, add Moodle renewal to the extension:
   - open the launch URL in a tab;
   - catch the moodlemobile://token=… redirect;
   - post the whole link with its passport;
   - renew inside VTC's 2-hour Moodle window, and only while the browser is signed in to Moodle.
3. Show Moodle's status in the popup next to VTC's, with the copy in both locales.
4. Run the extension-validation checks your environment can run. Then write me a short checklist, like
   PROMPTS.md › 1, to test Moodle renewal in my own Chrome.
5. Update "Status and next steps" in AGENTS.md.

Work on a branch and open a pull request.
```

## 3. Review a change

```text
Read AGENTS.md. Review the open pull request against its rules: privacy (no token, code, verifier or API key
logged or stored), no content scripts, minimal permissions, Manifest V3 service-worker state in storage, copy in
both locales. Run the extension-validation checks 1-3. Report what you'd change and why; don't push.
```
