# Prompts

Copy one of these into an AI agent (Muse AI, Claude Code, Codex…) that has this repository and a browser with
the extension loaded. The agent reads `AGENTS.md` and the skills in `.agents/skills/` first; the prompts only
say what to do now.

The agent has no phone and never gets your VTC password: when VTC's sign-in page opens, you sign in yourself.

## 1. Test VTC renewal

Do this first: everything else waits on it.

```text
Read AGENTS.md and the renew-flow and extension-validation skills.

Goal: confirm that VTC token renewal works with my real account, in this browser.

1. Run the extension-validation checks 1-3 (lint, JSON and locale keys, headless load check) and fix anything
   that fails.
2. Load extension/ unpacked in this browser. In its Settings, use the website address and API key I give you.
3. Press Renew now. When VTC's sign-in page opens, stop and ask me to sign in. Never type my password.
4. Tell me what happened: did the tab close by itself, and what does the popup say? If it stayed on
   "Renewing…", find out from the service worker console how VTC's sign-in ended (an HTTP redirect, a script
   or a form) and say what the extension would need to catch it. Don't print the code or the token.
5. If step 3 worked, run real-account checks 2, 3 and 5 from the extension-validation skill.
6. Update "Status and next steps" in AGENTS.md with what you found. Leave the phone question (check 4) to me.

Work on a branch and open a pull request. In it, list which checks ran and which didn't.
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
4. Run the extension-validation checks, then ask me to sign in to Moodle and test it in this browser.
5. Update "Status and next steps" in AGENTS.md.

Work on a branch and open a pull request.
```

## 3. Review a change

```text
Read AGENTS.md. Review the open pull request against its rules: privacy (no token, code, verifier or API key
logged or stored), no content scripts, minimal permissions, Manifest V3 service-worker state in storage, copy in
both locales. Run the extension-validation checks 1-3. Report what you'd change and why; don't push.
```
