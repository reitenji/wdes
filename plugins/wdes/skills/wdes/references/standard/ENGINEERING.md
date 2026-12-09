# Frontend engineering and change discipline

Framework-neutral: apply these rules through the existing repository's conventions. Do not introduce a particular stack, folder structure or rendering strategy solely for WDES.

| ID | Level | Rule | Verification | Basis |
|---|---|---|---|---|
| ENG-001 | MUST | Inspect existing UI primitives, patterns, tokens, route structure and relevant comparable modules before implementing changes. | Identify existing source files and reusable APIs. | WDES policy |
| ENG-002 | MUST | Reuse or extend suitable existing components before creating parallel implementations. If none fit, explain why. | Review component inventory and diff. | WDES policy |
| ENG-003 | MUST NOT | Introduce unrelated architectural refactors, dependency swaps, global styling changes or new component libraries in a scoped UI task. | Diff review and dependency comparison. | WDES policy |
| ENG-004 | MUST | Preserve existing folder/naming conventions, public component contracts and import/export boundaries unless authorized to change them. | Review changed paths and consumers. | WDES policy |
| ENG-005 | MUST | Preserve business logic, authorization, data contracts and expected user flows for visual-only tasks. Document approved intentional behavior changes separately. | Existing integration tests and scenario comparison. | WDES policy |
| ENG-006 | SHOULD | Keep component responsibilities clear; separate UI, business logic and data orchestration according to existing architecture. Avoid premature abstraction. | Review component boundaries and reuse rationale. | WDES policy |
| ENG-007 | SHOULD | Use the existing variant/state API for reusable elements. Avoid ad hoc visual overrides that break semantics or theming. | Inspect API usage and rendered states. | WDES policy |
| ENG-008 | MUST | Handle applicable states and errors using existing application patterns; keep controls operational and accessible. | Integration and interaction testing. | WDES policy |
| ENG-009 | SHOULD | Use appropriate route, tab or disclosure boundaries for independent tasks/content. Do not create unnecessary routes or assume routing solves rendering performance. | Review information architecture and profile runtime if needed. | WDES policy |
| ENG-010 | MUST | Keep changes reviewable and within authorized scope. Avoid unrelated formatting churn, duplicated styles and abandoned components. | Inspect final diff; verify removal safety. | WDES policy |
| ENG-011 | MUST | Follow existing lint, type-check and build conventions; run relevant test commands when available. | Record exact commands and results. | WDES policy |
| ENG-012 | SHOULD | Use representative stories, fixtures or previews to test shared components across supported states and themes. | Component tests/preview evidence. | WDES policy |
| ENG-013 | MUST NOT | Silence failing tests, bypass accessibility checks or replace actual controls with visual substitutes just to satisfy review. | Inspect test and implementation changes. | WDES policy |
| ENG-014 | MUST | Identify affected consumers before changing shared primitives or tokens; test relevant regressions and avoid unintended global changes. | Search references and test affected surfaces. | WDES policy |
