# Agent skills for this repository

Repository-level skills in the open Agent Skills format. Each folder holds a `SKILL.md` with `name` and
`description` front matter, plus any scripts it uses. They are self-contained (relative paths only) and tracked
in Git. `AGENTS.md` says when to load each one. `.claude/skills` is a link to this folder, so Claude Code finds
them too.

| Skill | Use for | Origin |
|---|---|---|
| `renew-flow/` | The VTC sign-in, catching the `vtchk://oauth` redirect, `loginMobileADFS`, `POST /api/vtc-token`, the service-worker state and renewal timing, and the planned Moodle renewal | Written for this repo |
| `extension-validation/` | What to run before finishing: oxlint, JSON and locale keys, the headless Chromium load check (`scripts/check-extension.mjs`), and the owner's real-account checks | Written for this repo |

No third-party skills are imported. If one is added, keep its upstream licence and record its source and
revision here, as recode-vtc-hk's `.agents/skills/README.md` does.
