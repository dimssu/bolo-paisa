# Repo conventions — bolo-paisa

## Git workflow: commit and push directly to `main`

For this repo, **always commit and push changes straight to `main`**. No
feature branches, no pull requests, no `--draft` workflows.

Why this is safe here:
- This repo has **no auto-deploy** wired up. Pushing to `main` does not
  ship anything by itself.
- Deploys are triggered manually by the operator, so there's always a
  human gate between a commit landing on `main` and code reaching
  production.
- The microservice is the only consumer; there are no other branches /
  forks / collaborators whose history a force-push could disturb.

Concretely:
- Make the edit on `main` (or check it out first if you arrived on
  another branch).
- `git add` the specific files touched.
- `git commit` with a clean message (no AI attribution per the user's
  global rule).
- `git push` to `origin/main`.
- Do **not** open PRs for routine changes. If a change is unusually
  risky and you want a review surface, ask first — don't open a PR by
  default.

If a previous step in the same session created a feature branch, finish
that one through merge/squash, then return to direct-to-`main` for
subsequent work.
