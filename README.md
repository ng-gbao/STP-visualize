# STP Visualizer

Explore Classic IEEE 802.1D in a static, English-language network lab. Open Learn & Explore for guided loops, election decisions and recorded experiments. Open Sandbox to build a network or edit a preset.

## Run locally

Use Node 24 and npm. Run `npm ci`, then `npm start` and visit port 8080 over HTTP. Hash routes work under a subdirectory. Opening index.html directly from disk prevents module and dataset loading in many browsers.

- `npm test` runs the DOM-free engine, graph oracle and snapshot comparisons.
- `npx playwright install --with-deps chromium` installs a browser when system Chromium is absent. Run `npm run e2e` for the browser tests and screenshots under test-results.
- `npm run build` copies the static application into dist. No runtime dependencies or CDN requests are required.
- `npm run format` formats source and tests.

## Try a failure

Load ET4230, set speed to 10×, press Play and pause after 30 simulated seconds. Select the s1–s2 cable and choose Fail link. Watch the alternate path open, then restore the cable. Select s3 to change its priority to 4096. In Triangle, send from h1 with STP off to observe duplicates, then enable STP and wait for the host ports to forward.

Connect expects two device clicks. Drag the background to pan. Restart preserves topology settings and resets the clock. Reset replaces the topology with Triangle. Export before replacing a custom network. Browser storage keeps the topology, not pending events.

## Release

GitHub Actions checks pull requests to main. A passing push to main uploads dist and deploys via the github-pages environment. Set Pages source to GitHub Actions. Expected path is /STP-visualize/. Never commit generated build or test output.

See [architecture](docs/architecture.md), [validation](docs/validation.md) and [reference audit](docs/reference-audit.md). Experimental data credit goes to [ng-gbao/ET4230-STP](https://github.com/ng-gbao/ET4230-STP).
