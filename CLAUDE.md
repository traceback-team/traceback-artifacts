# CLAUDE.md

Working rules for Claude Code in this repository.

This repository owns the TRACEBACK learning HTML, images, and the
`auth-flow-visualizer` skill. The backend source of truth is the separate
`traceback-team/traceback` repository; frontend and Vercel implementation live in
`traceback-team/traceback-client`.

Before changing a guide:

1. Check the current Git branch and create or switch to a task-specific branch
   before editing. Do not make artifact changes directly on `main` unless the
   user explicitly requests it.
2. Read `README.md` and `.claude/skills/auth-flow-visualizer/SKILL.md`. When
   creating or restructuring a learning path, also read
   `.claude/skills/question-led-learning/SKILL.md`.
3. Identify which statements describe general concepts and which describe
   current TRACEBACK code or deployed state.
4. For current-code claims, inspect `traceback-team/traceback` or
   `traceback-team/traceback-client` at an identifiable revision, as appropriate.
   Their default branches are `main`; use `development` or the named PR branch
   when documenting work that has not reached `main`.
   In a Claude Code cloud session, check which repositories the session actually
   has; do not assume the reader's iPad has a local checkout.
   If the relevant source is unavailable, say so and avoid asserting that code
   or infrastructure is current.
5. Edit only this repository's guides and supporting assets. Link source
   excerpts to the relevant source repository and revision, with line numbers where
   the skill requires them.
6. Run `python3 scripts/verify_site.py` and inspect the rendered page at a
   narrow and a desktop viewport when the visual layout changes.

The index at `docs/artifact/index.html` is the single entry point. Keep the
five AWS learning guides in their established reading order and preserve the
skill's Required artifact standard.

Before merging any artifact PR:

CodeRabbit's limit counts reviews, not files or lines, and every manual request
uses one. `.coderabbit.yaml` therefore reviews a PR once automatically and does
not re-review later pushes. To stay within the limit:

- Open the PR as a draft. Mark it ready only after the site checks and page
  inspection are done; that starts the automatic review.
- Collect all fixes for the findings into one push, then post
  `@coderabbitai review` once. Do not request a review after each commit.
- If the review is rate-limited, wait for the stated cooldown, check that no
  review of the current head is running or complete, and request it once.
- A rate-limited commit still shows a green `success` status. Only the
  description `Review completed` on the current head counts.
- CodeRabbit reviews the written content only. Check layout and interaction in
  a browser.

1. Wait for the CodeRabbit review to finish. Inspect its review, comments, and
   status check; `PENDING`, a rate-limit message, or no submitted review is not
   a passing review. Address valid findings and wait for the follow-up review.
2. Review the artifact content separately for accuracy against the named source
   revisions and observed infrastructure state. CodeRabbit code review does not
   replace this content review.
3. Merge only after both reviews and the site checks are complete. If CodeRabbit
   cannot finish, leave the PR open and report the blocker to the user.
