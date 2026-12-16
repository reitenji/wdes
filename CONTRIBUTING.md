# Contributing to WDES

[Türkçe](CONTRIBUTING.tr.md)

1. Branch from the latest `develop`. Use a short name such as `feature/rule-search`.
2. Push your changes and open a pull request targeting `develop`. Describe the task and how you verified the change. For UI changes, include a phone and desktop example.
3. Wait for the routing, validation and visual review workflows to pass before merging. Inspect the screenshot differences when a fixture changes.
4. To promote the integrated changes, open a separate pull request from this repository’s `develop` branch to `main`. Repeat the checks and use **Create a merge commit** to preserve the shared history.

See the [local checks](README.md#development) and [validation workflow](.github/workflows/validate.yml) for the tool versions used in CI.

## Branch protection

The routing workflow checks the source repository and branch. The validation workflow builds and tests the CLI and plugin. To enforce these checks, configure each target branch in **Settings → Branches**.

- Run a pull request first so the check names are available.
- Require a pull request and successful **PR branch flow** and **validate** checks from GitHub Actions. A solo maintainer can leave required approvals disabled.
- Disable bypasses, force pushes and branch deletion. Apply the same rules to `develop` and `main`.

[GitHub branch protection documentation](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
