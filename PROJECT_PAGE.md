# WHERE AM I? — The Mathematics Behind GPS

## UNVEILING TECHNOLOGY · Global Virtual Hackathon 2026

Your phone can estimate where it is without a satellite ever transmitting its coordinates. The receiver measures the apparent travel time of precisely timed satellite signals, turns those measurements into pseudoranges, and solves for its own position.

**WHERE AM I?** is an interactive scientific simulation that lets visitors inspect and perturb that mechanism instead of treating GPS as a black box.

## The question

How can a receiver calculate its own three-dimensional position when its local clock is not perfectly synchronised with satellite clocks?

## The mechanism

The simulator uses a simplified code-based pseudorange model. For each satellite, it combines geometric range, a shared receiver clock-range bias and a configurable individual signal delay/noise term. It then estimates four unknowns: East, North, Up and receiver clock bias.

The computational engine implements an iterative Gauss–Newton solve. Each linearised update is solved with column-pivoted Householder QR. The interface exposes the measurements, residuals, update history and geometry-based dilution-of-precision metrics.

## What visitors can explore

- Change the number of visible satellites and switch between well-spread, clustered and custom sky geometry.
- Adjust a selected satellite's azimuth and elevation.
- Add a shared receiver clock offset and watch the solver estimate it.
- Delay one satellite's signal and see how a pseudorange and position estimate respond.
- Add seeded measurement noise and compare repeatable scenarios.
- Inspect calculated East/North/Up coordinates, position error, clock bias, residuals, solver iterations, the Jacobian and DOP indicators.

## The surprising discovery

The receiver does not simply read coordinates from the satellites. It solves for its own position—and it must estimate how wrong its own clock is at the same time. That clock bias creates a fourth unknown, which is why the basic 3D model needs at least four independent satellite measurements.

## Technical implementation

- React, TypeScript and Vite.
- Original in-browser scientific engine.
- Synthetic local ENU satellite geometry and pseudorange generation.
- Pivoted Householder QR and Gauss–Newton iteration.
- Vitest unit and integrated acceptance tests.
- No backend, account, API key or location permission.

## Important limitation

This is a synthetic educational model, not an operational GPS receiver. It does not use live satellite ephemerides or decode navigation messages. It assumes satellite-clock corrections have already been applied and estimates only the receiver clock bias; it does not calculate the real broadcast satellite-clock corrections or other real-world corrections and receiver processes. Satellite positions are generated from user-controlled azimuth/elevation using a spherical-Earth slant-range approximation. See `SCIENTIFIC_MODEL.md` for the complete assumptions.

## Tools and dependencies

The application uses React and React DOM for the interface, Vite for development/build, TypeScript for static typing and Vitest for automated tests. The scientific calculations are original project modules in `src/engine/`.
