# Prompts

Copy one of these into an AI agent (Muse AI, Claude Code, Codex…) that has this repository and a browser with
the extension loaded. The agent reads `AGENTS.md` and the skills in `.agents/skills/` first; the prompts only
say what to do now.

The agent has no phone. When a task needs your VTC sign-in or your website API key, it asks you for them in the
chat, and follows AGENTS.md "Signing in and the API key":
- it types them only into VTC's or Microsoft's sign-in page and the extension's Settings;
- it never writes them anywhere;
- you approve Microsoft Authenticator on your phone.

If you can type into the agent's browser yourself, do that instead.

Order: **0** once, then **1**. **2** only after 1 works.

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
2. Tell me what your environment can actually do. Answer yes or no for each, and try it rather than guessing:
   - run shell commands, bun and python3;
   - launch Chromium headless (the validation script needs it);
   - open a real browser window that I can see and type into;
   - load an unpacked extension (chrome://extensions → Developer mode → Load unpacked);
   - open the extension's popup, its settings page and its service worker console.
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

## 1. Sign in and test VTC renewal

Everything else waits on this.

```text
Read AGENTS.md ("Signing in and the API key" especially) and the renew-flow and extension-validation skills.

Goal: sign this browser in to VTC through Moodle, set up the extension, and confirm VTC renewal works with my
real account.

1. In the browser that has the extension loaded (load extension/ unpacked if it isn't), open
   https://moodle.vtc.edu.hk.
2. Follow it to VTC's sign-in, and tell me each domain it passes through.
3. Ask me for my CNA address and password, and enter them only on a VTC or Microsoft sign-in page.
4. If it asks for Microsoft Authenticator approval, tell me straight away, together with the number shown on the
   page if there is one. Then wait for me to say I've approved it. If it times out, tell me, and ask before
   trying again.
5. Once Moodle has loaded, tell me which Moodle address it ended on (e.g. moodle2425.vtc.edu.hk).
6. Open the extension's Settings:
   - keep the website address https://vtc.windowsed.me unless I give you another one;
   - ask me for my API key (vtct_…) and paste it in;
   - press Save, and allow the site when Chrome asks.
   Check that the popup no longer says "Set up first".
7. Press Renew now. Because the browser is already signed in, it may finish without asking anything. Tell me:
   - whether a sign-in form appeared;
   - whether the tab closed by itself;
   - what the popup says.
   If it stayed on "Renewing…", check the service worker console for how VTC's sign-in ended (an HTTP redirect,
   a script or a form), without printing the code or the token, and say what the extension would need to catch
   it.
8. If step 7 worked, run real-account checks 2, 3 and 5 from the extension-validation skill. Check 3 signs the
   browser out, so do it last, and ask me before signing in again.
9. Update "Status and next steps" in AGENTS.md with what you found. Leave the phone question (check 4) to me.

Don't change extension code in this task. For the AGENTS.md update, work on a branch and open a pull request
that lists which checks ran and which didn't.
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
4. Run the extension-validation checks, then test it in this browser. If Moodle needs a sign-in, follow
   AGENTS.md "Signing in and the API key".
5. Update "Status and next steps" in AGENTS.md.

Work on a branch and open a pull request.
```

## 3. Review a change

```text
Read AGENTS.md. Review the open pull request against its rules: privacy (no token, code, verifier or API key
logged or stored), no content scripts, minimal permissions, Manifest V3 service-worker state in storage, copy in
both locales. Run the extension-validation checks 1-3. Report what you'd change and why; don't push.
```
