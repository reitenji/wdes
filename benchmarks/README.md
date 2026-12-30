# Verification fixtures

The suite starts a loopback server and runs checks against a small Turkish settings form. All UI defects are synthetic. Its outputs exercise WDES policy decisions and adapter behavior for these inputs. They do not estimate accuracy across real products.

| Case | Evidence / expected observation |
|---|---|
| F01 | Accessible native button and contrast on a responsive page. No blocking finding. |
| F02 | Icon-only button exposes no name. axe reports `button-name`. |
| F03 | Rendered low-contrast text. axe reports `color-contrast`. |
| F04 | Fixed 600px main area overflows at a 320px viewport. |
| F05 | Approved brand gradient and semantic text color produce no policy finding. |
| F06 | Unapproved literal text color in a token-governed component is blocked. |
| F07 | Enter submits the form but the visible confirmation is missing. |
| F08 | Missing scanner target produces insufficient evidence. Unit tests also cover integrity mismatch, crash, timeout and malformed output. |
| F09 | Chromium's accessibility tree and axe report the same control. Both native records survive grouping. |
| F10 | Existing noncritical drift remains visible and can be accepted under the configured baseline policy. |
| F11 | The long Turkish action label and three states are checked at 320px in light and dark themes. |
| F12 | Incomplete legacy-style PASS data is rejected. |
| IMPECCABLE | A pinned native engine scans a CSS decoration fixture. Native observations remain available for review. |
| PERF | Five warm-cache browser navigations produce a median and supporting observations. |
| VIS-SAME / VIS-DIFF | An exact reference matches; changed rendered text contrast produces a visual regression. |

Use stable Rust, Node.js, Chromium and the pinned npm packages below. Install them in a temporary directory so the browser fixtures and the temporary screenshot project can resolve the same dependencies. Set `WDES_CHROMIUM`, `WDES_AXE_JS` (axe-core 4.11.4) and `WDES_IMPECCABLE_BIN` (native 0.1.35). Then run:

```sh
deps=$(mktemp -d)
npm install --prefix "$deps" --ignore-scripts --no-audit --no-fund playwright@1.56.0 postcss@8.5.6 axe-core@4.11.4
export NODE_PATH="$deps/node_modules"
export WDES_AXE_JS="$NODE_PATH/axe-core/axe.min.js"
manifest=plugins/wdes/skills/wdes/native/Cargo.toml
cargo test --locked --manifest-path "$manifest" --test experience -- --ignored
cargo run --release --locked --manifest-path "$manifest" --example benchmark -- --out ../wdes-benchmark --port 4178
```

Each case writes a fresh policy, manifest, raw stdout/stderr and execution records where applicable. Browser checks preserve the native axe result or captured image. `results.json` contains fixture decisions and timings. `metrics.json` records precision and recall against the five seeded defects in F01–F07, including the two clean controls. For a full local run, use [check-local.sh](../scripts/check-local.sh) from the repository root. The printed evidence directory contains the benchmark results. Comparison across products, assistive-technology usability, cross-browser coverage, field metrics and blinded human ratings are outside this fixture suite.

## Rule examples

Run `bash scripts/check-local.sh` from the repository root. The local pre-push check also runs this suite. Open `standards/cases.json` in the printed evidence directory for the paired examples, observations and screenshot filenames. The runner rejects missing or duplicate rule IDs, page errors, and paired assertions that accept the counterexample or reject the intended example.

The seven [scenario files](standards/) use synthetic data. Browser pairs replay the same task on two isolated page states. The remaining pairs are review material such as code, exception records, and field or lab reports. For a judgment call, inspect the task and both examples against the catalog criterion. Keep approval pending when user evidence or human review is missing. Passing this suite does not grant a product release decision.

Every example marked Automatic also runs through `wdes-native audit` on both inputs. Inspect `standards/native/<ID>/` for policies, findings and evidence. The native rule ID may identify a narrower issue, such as A11Y-002 for the icon name in UI-011.

## Measured reference run

### Native CLI · 2.2.0 reference measurements

On one Windows x64 machine, the following wall-clock medians include process startup and output capture. Inventory also includes Git and manifest reads. Each executable had two warm-ups followed by 15 measured invocations, alternating execution order. The Python 3.12.14 and optimized Rust outputs matched as parsed JSON for each invocation.

| Operation | Fixture | Python | Rust |
|---|---|---:|---:|
| `inventory` | 2,424 tracked paths including 24 package manifests | 247.89 ms | 97.49 ms |
| `rules search contrast --category A11Y --json` | Shipped 96-rule catalog | 107.30 ms | 28.67 ms |

These measurements cover two CLI commands. Full browser audit timing depends on the browser, page, and configured checks.

### Browser and audit fixtures

The [reference execution](https://github.com/reitenji/wdes/actions/runs/48269926525) found all five seeded defects across F01–F07 and reported zero extra findings. Both clean controls passed. The duplicate-control test preserved the Chromium and axe records in one finding. The screenshot comparator accepted the matching reference and flagged the modified specimen. This run also executed the pinned Impeccable engine, five-sample timing check and all six light/dark state combinations. Use the check on the release commit for the most recent execution.
