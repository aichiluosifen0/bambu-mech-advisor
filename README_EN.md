[中文](README.md) | **English**

# FDM Mech Advisor · Cross-brand FDM/FFF Process Advisor

[![Release](https://img.shields.io/github/v/release/aichiluosifen0/bambu-mech-advisor?style=flat-square)](https://github.com/aichiluosifen0/bambu-mech-advisor/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/aichiluosifen0/bambu-mech-advisor/ci.yml?branch=main&style=flat-square)](https://github.com/aichiluosifen0/bambu-mech-advisor/actions)
[![Online Demo](https://img.shields.io/badge/Demo-online-brightgreen.svg?style=flat-square)](https://aichiluosifen0.github.io/bambu-mech-advisor/)

A **cross-brand FDM/FFF process advisor for mechanical parts**. Import STEP/STL models, define loads and constraints, and obtain print orientation, infill and wall recommendations, simplified strength checks, and traceable reports.

[Live demo](https://aichiluosifen0.github.io/bambu-mech-advisor/) · [Offline download](https://github.com/aichiluosifen0/bambu-mech-advisor/releases/latest) · [Usage guide (Chinese)](docs/USAGE.md) · [Changelog](CHANGELOG.md) · [Issues](https://github.com/aichiluosifen0/bambu-mech-advisor/issues)

![Application screenshot](docs/images/overview.png)

> **Engineering boundary:** This project is not a slicer or a structural safety certification tool. L2 results are simplified theoretical estimates and cannot replace finite element analysis, material testing, professional engineering review, or physical part validation.

## Contents

- [Overview](#overview)
- [Bring your own printer and materials](#bring-your-own-printer-and-materials)
- [Features](#features)
- [Quick start](#quick-start)
- [Data and evidence levels](#data-and-evidence-levels)
- [Testing](#testing)
- [Repository layout](#repository-layout)
- [Current limitations](#current-limitations)
- [Contributing](#contributing)
- [License](#license)

## Overview

FDM Mech Advisor turns CAD geometry, load cases, printer profiles, and material data into explainable FDM/FFF process recommendations. Bambu Lab profiles are included as editable presets, but the project is **not limited to Bambu Lab**. Printers, materials, and slicers from other brands can be added through the profile system.

Core workflow:

```text
Profiles → Import STEP/STL → Define loads and constraints → Compatibility and data checks
→ Print orientation → Simplified strength check → Infill and walls → Report and test feedback
```

## Bring your own printer and materials

Printer and material data are not hard-coded as the only valid answers:

- **Printer profiles:** Add any FDM/FFF printer brand and record its model, build volume, nozzle, temperature limits, firmware, compatible materials, and data sources. Included Bambu Lab profiles are editable presets, not proof that your specific machine has been validated.
- **Material profiles:** Materials are identified by manufacturer and grade. Record tensile, compressive, interlaminar shear, thermal, and process data together with test standards, print direction, sample count, source, and confidence.
- **Process profiles:** Combine a base machine and material profile with nozzle and process settings without overwriting the source profiles.
- **Project snapshots:** Store the exact configuration version and key parameter values used by a project. Later profile updates do not silently rewrite historical projects.

Material completeness is classified from D0 to D3. Missing direction-dependent properties cause an automatic downgrade to L1, with no quantitative utilization result. Demo data exists only in page memory and must not replace real measurements.

## Features

- **Native STEP topology:** Face / Edge / Vertex picking with assembly-instance identity, hover preview, multi-selection, and box selection.
- **Process gates:** 12 three-state rules covering machine compatibility, materials, build volume, and data completeness.
- **Print orientation:** Enumerates 24 orthogonal orientations using overhang, support, contact area, and strength constraints.
- **Simplified L2 checks:** Axial tension/compression, bending, torsion, contact bearing, and direction-dependent allowables. Strength remains a hard constraint.
- **Infill and walls:** Recommendations based on structural classification and utilization, with rule-based and theoretical estimates clearly separated.
- **Reports and traceability:** Markdown reports, project JSON, immutable configuration snapshots, and model-hash validation.
- **Local-first:** Three.js and OCCT-WASM are included. Model import works offline when local dependencies are present.

## Quick start

Python 3 is required. No npm dependencies are needed to run the application.

```bash
git clone https://github.com/aichiluosifen0/bambu-mech-advisor.git
cd bambu-mech-advisor
```

Serve the application with a local HTTP server and open the address and port provided by that server.

The application must be served over HTTP. Opening `index.html` directly prevents the browser from loading WASM correctly. Keep `index.html`, `three.min.js`, `occt-js/`, and `occt/` in their original relative layout.

Alternatively, download the **offline ZIP** from [Releases](https://github.com/aichiluosifen0/bambu-mech-advisor/releases/latest), extract it, and start the included application in the same way.

## Data and evidence levels

| Level | Meaning |
|---|---|
| L1 | Rule-based recommendation, used when material data is insufficient |
| L2 | Simplified theoretical estimate; not experimental or simulation validation |
| L2* | In-memory demo data; not allowed for engineering delivery |
| L3 / L4 | Simulation / experimental validation; not implemented yet |

Built-in material profiles contain no fabricated strength data. Missing in-plane or interlaminar properties downgrade the result to L1 without a quantitative utilization value. Demo data stays in page memory and is not written to material profiles.

## Testing

Logic tests require Node.js 20+:

```bash
npm test
```

Real STEP browser acceptance additionally requires Chromium/Edge and `puppeteer-core`:

```bash
npm install
npx puppeteer browsers install chrome
npm run test:browser
```

Set `BROWSER_PATH` to use an existing browser and `TEST_BASE_URL` to test a running server. See the [usage guide (Chinese)](docs/USAGE.md) for details.

## Repository layout

```text
index.html                    Application (vanilla HTML/CSS/JavaScript)
three.min.js                 Three.js r150
occt-js/                      Native topology WASM kernel
occt/                        STEP fallback kernel
tests/logic.test.js           Logic tests extracted from real application code
tests/browser.test.js        Edge/Chromium acceptance tests with real files
tests/fixtures/              STEP acceptance models
scripts/package_release.py   Offline package and SHA-256 checksum generation
docs/                        Usage guide and screenshots
licenses/                    Third-party license texts
```

## Current limitations

- **Insufficient experimental data:** Laboratory D2 material data has not been collected. Built-in profiles are not valid strength evidence.
- **Uncalibrated infill efficiency:** Infill efficiency factors are common empirical values, not calibrated with this project's bending or tensile specimens. Use them for trend comparison only.
- **Approximate geometry recognition:** Face, edge, and hole classification relies mainly on mesh fitting rather than exact OCCT analytic queries. Complex assemblies, large files, and degenerate geometry require manual review.
- **No slot recognition:** Hole detection covers through holes, blind holes, stepped holes, outer cylinders, and hole candidates, but not complete slot recognition.
- **Simplified L2 model:** Variable section details, stress concentrations, creep, residual stress, and contact nonlinearity are omitted. Edge and vertex loads are converted to equivalent resultants, not finite element nodal loads.
- **No L3/L4 validation yet:** There is no finite element mesh or solver, and no completed physical printing or mechanical testing. Results must not be described as simulation or experimental conclusions.
- **Single-machine, single-user design:** Configuration and projects are stored mainly in browser localStorage. Multi-user collaboration, cloud sync, access control, and direct slicer integration are not implemented.
- **CAD geometry is not embedded in project JSON:** Reimport the same model before restoring a project. Old loads are not bound when the model hash differs.

## Contributing

Report problems through [Issues](https://github.com/aichiluosifen0/bambu-mech-advisor/issues). Run the tests before submitting changes and read the [contribution guide (Chinese)](CONTRIBUTING.md).

[![Issues](https://img.shields.io/github/issues/aichiluosifen0/bambu-mech-advisor.svg?style=flat-square)](https://github.com/aichiluosifen0/bambu-mech-advisor/issues)
[![Last Commit](https://img.shields.io/github/last-commit/aichiluosifen0/bambu-mech-advisor.svg?style=flat-square)](https://github.com/aichiluosifen0/bambu-mech-advisor/commits/main)

## License

Original project code is released under the [MIT License](LICENSE). Third-party components retain their own licenses; see [Third-party notices](THIRD_PARTY_NOTICES.md).
