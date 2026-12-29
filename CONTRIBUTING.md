# Contributing to WDES

[Türkçe](CONTRIBUTING.tr.md)

1. Branch from the latest `develop`. Use a short name such as `feature/rule-search`.
2. Push your changes and open a pull request targeting `develop`. Describe the task and how you verified the change. For UI changes, include a phone and desktop example.
3. Run the full suite locally before merging. Review any screenshot differences and wait for **PR branch flow** and **validate** on GitHub.
4. To promote the integrated changes, open a separate pull request from this repository’s `develop` branch to `main`. Repeat the checks and use **Create a merge commit** to preserve the shared history.

## Pre-push checks

Use the [clone command](README.md#development) for a new checkout. In an existing trusted clone, pull these changes and run this once from the repository root.

```sh
git config --local core.hooksPath .githooks
```

First check `git config --get core.hooksPath` and `.git/hooks/` for active hooks. If you use a hook manager, integrate the [shared hook](.githooks/pre-push) with it instead of replacing its configuration. Git executes hooks from the current branch, so review changes before using untrusted branches.

The hook tests each distinct outgoing tip in a temporary checkout. Uncommitted files stay out of the test. A failure stops the push. Deletions are skipped. Keep the remote references current with `git fetch origin`. Hook updates arrive with the repository. Git stores activation locally for each clone.

## Local checks

From a trusted checkout, run `bash scripts/check-local.sh` on macOS (Intel or Apple Silicon), Linux x64 or Windows x64. On Windows use Git Bash from Git for Windows, native Node.js and stable MSVC Rust with the C++ build tools. Use Git, stable Rust with rustfmt and Clippy, Node.js 20+, npm and curl. The script uses the local `origin/develop` ref. Fetch first or pass a different base as the first argument.

The [runner](scripts/check-local.sh) downloads pinned test tools, uses an isolated Codex home for plugin installation and starts one headless Chromium process. Set `WDES_CHROMIUM` to an existing executable to skip the Playwright shell download. Set `WDES_IMPECCABLE_BIN` to a verified native engine 0.1.35 to reuse it. The path printed at startup contains the audit, portable skill, benchmark and four visual reports. Inspect changed pixels in each report's `index.html`.

GitHub checks branch routing, formatting, CLI contracts and portable tooling on PRs. A push to main does not start another suite. For a release that needs Linux, Windows and both Mac architectures, manually run **Actions → Validate WDES → Run workflow** on a trusted ref. This also tests marketplace installation from the selected Git commit.

## Branch protection

The routing workflow checks the source repository and branch. The [validation workflow](.github/workflows/validate.yml) runs the quick checks. To enforce these checks, configure each target branch in **Settings → Branches**.

- Run a pull request first so the check names are available.
- Require a pull request and successful **PR branch flow** and **validate** checks from GitHub Actions. A solo maintainer can leave required approvals disabled.
- Disable bypasses, force pushes and branch deletion. Apply the same rules to `develop` and `main`.

[GitHub branch protection documentation](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
