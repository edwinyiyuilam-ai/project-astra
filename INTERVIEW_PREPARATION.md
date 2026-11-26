# Technical judge interview preparation

## How does the simulation work?

The synthetic observation generator creates one pseudorange per visible satellite. The applied delay is bound to a dedicated target ID; changing the editor selection does not move the delay. If that target is hidden, the effect is suspended and resumes only when the same satellite is visible again. It uses the satellite's ENU coordinate, a fixed hidden simulation truth, a common receiver clock-range offset, an optional delay assigned to a fixed satellite ID (separate from the currently selected editor satellite) and deterministic Gaussian noise. The solver receives only satellite coordinates and pseudorange observations, with a declared initial estimate.

## Why are there four unknowns?

The receiver position has three coordinates: East, North and Up. Its receiver clock is not perfectly synchronised, so the solver also estimates one common clock bias expressed as range. That produces four unknowns. At least four independent measurements are needed for the basic four-unknown solution, but poor geometry can still make the solution weak or rank-deficient.

## Why is the measurement called a pseudorange?

It is an apparent range formed from signal timing. It includes geometric range plus receiver clock bias and measurement/propagation errors. It is not automatically identical to the true geometric distance.

## Why does the receiver need to estimate clock bias?

A receiver's clock is not an atomic satellite clock. If its timing is offset by `δt`, every pseudorange is shifted by approximately `c δt`. The solver estimates that shared range term along with position. The clock experiment changes all raw measurements but should leave the estimated position substantially unchanged in ideal conditions.

## What does the Jacobian mean?

The Jacobian contains partial derivatives of each predicted pseudorange with respect to East, North, Up and clock-range bias. Its first three entries describe how the geometric range changes for a small change in each coordinate. The final entry is 1 because a one-kilometre increase in clock-range bias adds one kilometre to every predicted pseudorange.

## How does Gauss–Newton work here?

At the current estimate, the solver calculates predicted ranges and residuals. It linearises the model using the Jacobian, solves for a parameter update, and applies a residual-reducing step. It repeats until the position and clock updates are sufficiently small or a failure/iteration limit is reached.

## Why use least squares?

With more than four observations, noisy or delayed pseudoranges may not have one exact common solution. Least squares chooses an update that minimises the total squared residual. Extra satellites provide redundancy but do not automatically produce strong geometry.

## Why Householder QR with pivoting?

The linearised system can be poorly conditioned for clustered satellites. Forming normal equations squares the condition number and can lose numerical accuracy. The code instead uses column-pivoted Householder QR to solve the least-squares update and to derive the geometry covariance diagonals.

## What is DOP?

Dilution of precision describes geometry-driven amplification of measurement uncertainty. PDOP describes position geometry; TDOP describes clock geometry; GDOP combines both. DOP is not the same as the actual position error displayed by this synthetic run.

## How is failure detected?

The engine checks input dimensions and finite values, minimum measurement count, matrix rank, a QR diagonal-ratio stability heuristic, finite updates, residual-reducing steps, convergence tolerances and a 30-iteration cap. It displays a failure state instead of inventing a valid coordinate when the solve cannot be supported.

## Does the solver know the true answer?

No. The simulation generator needs a known receiver truth to create synthetic measurements. The solver function's input type contains only satellite coordinates, pseudorange observations and an optional initial estimate. Truth is used after solving to calculate educational position/clock error metrics.

## What are the key limitations?

The satellite directions and local coordinates are synthetic. The application does not decode broadcast navigation data or obtain actual satellite ephemerides. It assumes satellite-clock corrections have already been applied and estimates only receiver clock bias; it does not calculate real satellite clock corrections from navigation data. It also omits ionosphere, troposphere, relativity, Earth rotation during signal flight, receiver tracking, multipath and operational constellation management. It is a learning model, not a full GPS implementation.

## Where is each mechanism implemented?

- `coordinates.ts`: azimuth/elevation ENU vectors and spherical-Earth slant range.
- `pseudorange.ts`: speed-of-light conversions and synthetic observation generation.
- `jacobian.ts`: predicted pseudorange and derivatives.
- `leastSquares.ts`: column-pivoted Householder QR and covariance diagonal extraction.
- `gaussNewton.ts`: iterative positioning, backtracking, convergence and failure states.
- `dop.ts`: PDOP, TDOP and GDOP.
- `simulation.ts`: deterministic scenario assembly, solver call and separate truth-based evaluation.

## What third-party packages are used?

React and React DOM render the interface. Vite handles the development server and production bundling. TypeScript checks application code. Vitest runs the scientific test suite. There is no external numerical solver or hosted inference API.


### Why does the model only estimate receiver clock bias?

The teaching model assumes the satellite clock corrections have already been applied to the broadcast transmit-time information. It therefore focuses on the receiver's unknown clock offset. A real GPS receiver also uses satellite clock correction information carried in navigation data; implementing that correction process is outside this simulation's scope.

### What is the QR diagonal ratio?

The diagnostic is the ratio of the largest to smallest absolute diagonal entries of the pivoted triangular `R` factor. It is a rough stability indicator used by the solver, not a formal spectral condition number. The documentation and UI should not describe it as the true matrix condition number.
