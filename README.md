# WHERE AM I? — The Mathematics Behind GPS

A browser-based, interactive educational model of code-based GPS positioning. It demonstrates how a receiver estimates its local 3D position and its own clock bias from satellite pseudorange observations.

## Requirements

- Node.js 20.19+ or 22.12+
- npm 10+

## Run locally

```bash
npm install
npm run dev
```

Run `npm install` in a network-enabled environment to resolve dependencies and create `package-lock.json`, then commit that lockfile with the project. Use `npm ci` for repeatable clean installs once the lockfile exists.

Vite prints the local development URL (normally `http://localhost:5173`).

## Test and build

```bash
npm test
npm run build
npm run preview
```

The production output is written to `dist/`. It is a static site and can be hosted on GitHub Pages, Vercel, Netlify or another static web host. `base: './'` is configured for relative asset paths.

## What is implemented

- Synthetic satellite coordinates in a local East-North-Up frame, using a spherical Earth / GPS-altitude slant-range approximation.
- Pseudorange observation generation with common receiver clock bias, a delay bound to an explicit satellite ID, and seeded Gaussian noise.
- A four-unknown nonlinear least-squares position solver (East, North, Up, clock-range bias).
- Gauss–Newton iterations with residual-reducing backtracking and a maximum iteration limit.
- Column-pivoted Householder QR for the linearised least-squares updates.
- Residuals, position error, clock error and geometry DOP diagnostics.
- Interactive satellite count, clickable/keyboard-selectable sky-plot satellites, a visible-satellites-only editor list, azimuth, elevation, geometry presets, clock offset, applied per-satellite delay and measurement-noise controls.
- An opening nanosecond timing experiment with separate preview and applied states; applying a delay changes only its target satellite pseudorange and reruns the position solver. The target is independent of the currently selected editor satellite, and a hidden target is paused rather than reassigned.
- Clock, signal-delay and geometry experiments; solver trace and Jacobian inspection.

## Scientific boundaries

This is a synthetic educational model, not a live GPS receiver. It assumes satellite-clock corrections have already been applied, and estimates only the receiver clock bias. It does not calculate satellite clock corrections from broadcast navigation messages, acquire real ephemerides, or model ionosphere, troposphere, relativity, Earth rotation during signal propagation, receiver tracking loops, multipath or constellation management. Its satellite directions and positions are generated for the simulation and must not be represented as live GPS data.

The simulator knows the synthetic truth only to calculate educational error metrics. The positioning function receives only satellite coordinates and pseudorange observations; it does not receive the truth.

## Architecture

- `src/engine/`: physical conversions, coordinate model, synthetic constellation, pseudorange generator, Jacobian, QR factorisation, Gauss–Newton solver, DOP and simulation assembly.
- `src/components/`: reusable visual components.
- `src/app/`: dashboard, experiments and learning interface.
- `tests/`: unit and acceptance tests for the scientific engine.
- `SCIENTIFIC_MODEL.md`: equations, conventions and simplifications.
- `PROJECT_PAGE.md`: submission-ready public description.
- `DEMO_SCRIPT.md`: 90-second demonstration.
- `INTERVIEW_PREPARATION.md`: technical judge preparation.
- `AI_USAGE.md`: transparent AI-assisted development record.
- `ATTRIBUTIONS.md`: dependency and asset attribution.

## Accessibility and privacy

The application does not request browser location, use an account, require an API key or transmit simulator inputs to a backend. Controls are native keyboard-accessible HTML inputs. The layout responds to mobile, tablet and desktop widths and respects reduced-motion preferences.
