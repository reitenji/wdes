# Engine selection for WDES 2.0

| Tool | Integration decision | Evidence and limits |
|---|---|---|
| Impeccable | Opt-in pinned native static detector. Its raw SARIF and native findings are retained. | Native 0.1.35 was exercised on a CSS specimen in GitHub Actions. Aesthetic findings require project review. The ADR's skill/package version and the engine binary version are independent. [Upstream release](https://github.com/pbakaus/impeccable/releases/tag/engine-v0.1.35) |
| axe-core | Optional rendered accessibility checks. | Version 4.11.4 is loaded into Chromium only after matching the upstream minified file hash. Tested button names and contrast. [Source and license](https://github.com/dequelabs/axe-core) |
| Playwright | Browser transitions, assertions, screenshots and layout measurements. | Benchmark uses the Python 1.56.0 package and installed Chrome. Browser build is recorded in evidence. [Project](https://github.com/microsoft/playwright-python) |
| PostCSS | Optional project-native parser for explicit CSS policy. | Uses declaration AST and rule context; reports the installed version. Benchmarked with 8.5.6. [Project](https://github.com/postcss/postcss) |
| UI Craft | Candidate for richer token and design-system analysis. | Source review in ADR-001. No direct benchmark comparison with the selected parser. [Project](https://github.com/educlopez/ui-craft) |
| XIAS | Reference for project-specific browser and state gates. | Source review in ADR-001. The default suite is product-scoped. [Project](https://github.com/plugin87/ux-ui-agent-skills) |
| Broom | Candidate for project-specific drift detection. | Source review in ADR-001. Additional detection coverage has not been measured. [Project](https://github.com/boburxd/broom-design) |
| UI UX Pro Max | Optional design research for greenfield projects. | No runtime dependency or enforced visual preset. [Project](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) |

WDES ships original adapter code. Third-party engine binaries, browser bundles and third-party skill text are provisioned separately. Impeccable and Playwright are distributed upstream under Apache-2.0, axe-core under MPL-2.0, and PostCSS under MIT. WDES has no selected public redistribution license. Maintain the project as private until the owner chooses its public licensing terms.
