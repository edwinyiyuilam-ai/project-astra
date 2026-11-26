# Release validation report — Project ASTRA

Date: 26 November 2026

## Release status

**Release candidate prepared; not production-certified.** The scientific engine has passed strict standalone TypeScript compilation and direct numerical regression tests. The full React/Vite application cannot yet be certified because dependencies cannot be installed in this environment, so the Vitest runner, Vite build, production preview, browser checks and hosted deployment remain outstanding.

## Verified in this release pass

- Strict standalone TypeScript compilation of `src/engine/*.ts` and `src/utils/*.ts`: **passed**.
- TypeScript/TSX syntax transpilation: **18 of 18 files, zero syntax diagnostics**. This is not full semantic type-checking of the React application.
- CSS parsing with `tinycss2`: **286 top-level rules parsed; zero parse errors**.
- GitHub Pages workflow YAML parsing: **passed**.
- Direct release-regression scenarios against the freshly compiled scientific engine: **10 of 10 passed**. The Vitest source contains **22 test cases**, including reset-state and delay-target regression tests; Vitest itself could not execute.
- Existing scientific verification report records **15 of 15 earlier direct numerical checks passed**; those earlier results are retained as prior verification, not represented as a Vitest run.

### New direct release-regression checks (10/10)

1. Nominal orbital altitude constant is 20,200 km.
2. 250 ns converts to 74.9481145 m.
3. Default six-satellite solution converges.
4. A 250 ns applied delay changes G03 pseudorange by 74.948 m.
5. Changing the selected editor satellite from G03 to G02 does not move the applied delay.
6. Hiding the target satellite suspends the delay; it does not transfer to a visible satellite.
7. Restoring the target satellite makes the delay apply to that same satellite again.
8. `createDefaultConfig()` restores default count, geometry, clock, delay target, delay amount, noise and seed; the App reset handler also resets the timing preview to 250 ns and increments the recompute key (verified by source inspection).
9. A +37.5 µs common receiver clock offset is estimated independently.
10. Clustered geometry retains a higher PDOP than the well-spread preset.

## Final-review fixes applied

- Added `delayedSatelliteId` as a separate state field from `selectedSatelliteId`. Editing or selecting a different satellite can no longer transfer an already-applied delay.
- If the target satellite is outside the visible subset, its delay is paused. It remains assigned to that same satellite and resumes if that satellite becomes visible again.
- The timing section labels the slider value as **PREVIEW** and the current solver input as **APPLIED**, including the target satellite. A preview does not affect solver measurements until Apply is pressed.
- The main simulation Reset handler restores the default simulation configuration, the default timing-preview value, and requests recomputation. The default configuration restores satellite count, geometry and all satellite angles, selected satellite, applied delay target/amount, clock offset, measurement noise and random seed.
- Clearing a delay removes both its amount and target ID.
- The applied-delay control explicitly identifies its target and explains paused behaviour if that satellite is hidden.
- Updated the unit-test source with a regression case for changing selection, hiding the target and restoring it.
- Updated README and deployment documentation to describe the release behaviour and deployment workflow status.

## Blocked / not verified

A fresh `npm install --no-audit --no-fund --fetch-retries=0 --fetch-timeout=10000` failed with `EAI_AGAIN` while resolving `registry.npmjs.org`. The dependency packages are not present in `node_modules`, and the npm cache does not contain the required package metadata.

As a result:

- **`package-lock.json`: not generated.** It would be unsafe to fabricate dependency resolutions or integrity hashes.
- **Vitest suite: not run.** `vitest` is not installed. Running `npm test` returned exit code 127 (`vitest: not found`).
- **Full React TypeScript project check: not run.** The standalone engine compiles, and TSX syntax transpiles, but React type declarations are unavailable.
- **`npm run build`: failed before bundling.** The command was executed and `tsc -b` reported missing `react`, `react/jsx-runtime`, React type declarations, `vitest/config` and `@vitejs/plugin-react`. This is a dependency-installation failure; no production bundle is available.
- **Production preview: not launched.**
- **Browser interactions: not verified in Chromium.** The app cannot be served without its React/Vite dependencies. This includes pointer/keyboard selection, timing apply, clock correction and geometry experiments.
- **Desktop/mobile browser layout: not verified.** Responsive CSS rules exist and parse, but actual viewport rendering has not been tested.
- **GitHub repository: not created or pushed.** The available GitHub connection can inspect and modify existing repositories, but does not expose a repository-creation action in this environment. No existing repository was selected or modified on the user's behalf.
- **GitHub Pages: workflow prepared, deployment not run.** The workflow uses `npm ci` when a lockfile exists and falls back to `npm install` until then. Its YAML parsed successfully, but there is no public repository or workflow run, so no public URL can be reported. The release ZIP passed archive-integrity testing.

## Manual release gates

On a network-enabled development machine:

```bash
npm install
npm test
npm run build
npm run preview
```

Commit the generated `package-lock.json`. Then create a public GitHub repository, push the project to its `main` branch, select **GitHub Actions** as the Pages source, and verify the workflow run and deployment URL. Before declaring release complete, test the following in an actual browser:

- Reset after changing satellite count, geometry, clock offset, delay target/amount, preview, noise and seed.
- Apply a timing preview and verify the measurement table and position solution update.
- Change the editor selection after applying a delay; verify that the delay remains assigned to its original satellite.
- Hide the delay target; verify the paused status and zero delay on other visible satellites; restore it and verify it resumes on the original target.
- Use keyboard Enter/Space and pointer selection in the sky plot.
- Exercise clock correction and well-spread/clustered geometry experiments.
- Inspect desktop, tablet and mobile viewport layouts, including horizontal overflow and control accessibility.

## Release conclusion

**Scientific engine: verified for the checks above. Application release: pending.** The complete site must not be described as built, browser-tested or deployed until dependency installation, Vitest, full project type-check/build and real browser checks succeed.
