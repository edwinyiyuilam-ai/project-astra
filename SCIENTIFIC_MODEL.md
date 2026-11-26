# Scientific model and assumptions

## 1. Positioning model

The application demonstrates one simplified form of GPS code-based positioning in a local East-North-Up (ENU) frame. Positions and distances are in kilometres in the numerical engine. The speed of light is the exact defined value:

- `c = 299,792,458 m/s`
- `c = 299,792.458 km/s`

For satellite `i`, the synthetic pseudorange is:

`ρᵢ = ||Sᵢ − R|| + b + εᵢ`

where `Sᵢ` is the satellite coordinate, `R = [x, y, z]` is the receiver coordinate, `b = c δt` is receiver clock offset expressed as a range, and `εᵢ` is the applied delay assigned to satellite ID `delayedSatelliteId` plus seeded measurement noise in this model. The applied delay target is stored separately from the satellite currently selected in the editor.

The four unknowns are East, North, Up and receiver clock-range bias. At least four independent observations are needed for the basic four-unknown solution. Four observations alone do not guarantee a well-conditioned geometry.

**Satellite-clock assumption:** this simplified observation model treats satellite clock corrections as already applied to the transmitted-time information. It estimates the receiver clock bias only. It does not calculate satellite clock corrections from broadcast navigation data.

## 2. Time-to-range conversion

`d = c Δt`

The interface calculates these values from the exact speed of light. Examples:

| Timing | Range equivalent |
|---:|---:|
| 1 ns | 0.299792458 m |
| 10 ns | 2.99792458 m |
| 100 ns | 29.9792458 m |
| 1 µs | 299.792458 m |

## 3. Synthetic satellite geometry

Azimuth `A` is clockwise from North and elevation `E` is above the local horizon:

- `uEast = cos(E) sin(A)`
- `uNorth = cos(E) cos(A)`
- `uUp = sin(E)`

The spherical-Earth approximation uses Earth radius 6,371 km and an approximate GPS orbital altitude of **20,200 km**. This is the commonly published nominal altitude for GPS satellites in medium Earth orbit (see the [FAA GPS space-segment description](https://www.faa.gov/about/office_org/headquarters_offices/ato/service_units/techops/navservices/gnss/gps/spacesegments) and [GPS.gov space segment](https://www.gps.gov/space-segment)). For orbital radius `Rs` and elevation `E`, the surface-to-satellite slant range is:

`d = −Re sin(E) + sqrt(Rs² − Re² cos²(E))`

The generated satellite coordinate is the ENU direction vector multiplied by this slant range. The satellite positions are a synthetic teaching constellation. They are not actual broadcast ephemerides or a time-propagated orbital simulation. The clustered preset is intentionally exaggerated to stress-test poor geometry; it is not presented as a typical operational GPS sky view.

## 4. Pseudorange measurement generation

The simulator's observation generator receives the synthetic true receiver position to create measurements and to support later error evaluation. It adds:

1. Geometric range from receiver truth to satellite coordinate.
2. A common receiver clock offset, converted from microseconds to kilometres.
3. An optional delay applied only to the explicitly assigned delay-target satellite, converted from nanoseconds to kilometres. The UI selection does not change that target; if the target is hidden by the satellite-count control, the delay is paused rather than transferred.
4. Optional zero-mean Gaussian noise with user-selected standard deviation in metres.

A seeded PRNG makes the same scenario, seed and inputs repeatable.

## 5. Position solver

The solver receives only satellite coordinates and measured pseudoranges, plus a fixed declared starting estimate. It does not accept the true receiver position.

For a current estimate `p = [x, y, z, b]`, predicted range is:

`fᵢ(p) = sqrt((Sxᵢ − x)² + (Syᵢ − y)² + (Szᵢ − z)²) + b`

Residual is:

`vᵢ = ρᵢ − fᵢ(p)`

The Jacobian row is:

`[(x − Sxᵢ)/dᵢ, (y − Syᵢ)/dᵢ, (z − Szᵢ)/dᵢ, 1]`

The linearised update solves `H Δp ≈ v`. This implementation uses column-pivoted Householder QR rather than directly forming `HᵀH` for the update. It applies a residual-reducing backtracking step when needed and stops only when both position and clock-range updates are below the declared tolerances. It does not claim convergence merely because the iteration limit is reached.

## 6. Residuals and errors

Final residual for each observation is measured pseudorange minus predicted pseudorange at the final estimated state. Residual is not the same as the original simulated measurement error: the least-squares adjustment distributes discrepancies across the unknown state, especially when there are more than four measurements.

The simulation truth is used only after solving to calculate 3D, horizontal and signed vertical position error, plus the difference between actual and estimated receiver clock bias.

## 7. DOP

From the final geometry matrix, the program obtains the covariance geometry diagonals through the QR triangular factor. It reports:

- `PDOP = sqrt(Qxx + Qyy + Qzz)`
- `TDOP = sqrt(Qbb)`
- `GDOP = sqrt(PDOP² + TDOP²)`

DOP is a geometry-related amplification factor. It is not the current run's position error or an accuracy guarantee. DOP is unavailable when the geometry factorisation cannot be used reliably.

## 8. Limitations

This simulation does not fully implement broadcast navigation message decoding, real ephemeris acquisition, the calculation and application of satellite clock corrections, ionospheric correction, tropospheric correction, relativistic corrections, Earth rotation during signal propagation, real receiver signal tracking, multipath propagation modelling or operational satellite constellation management. For the simplified pseudorange equation, satellite clock corrections are assumed to have already been applied; only the receiver clock bias is estimated. The common clock bias and selected-satellite delay/noise terms are deliberately simplified teaching mechanisms.

The QR routine also reports a `qrDiagonalRatio`: the largest divided by the smallest absolute diagonal entry of its pivoted triangular `R` factor. This is used as a rough factorisation-stability diagnostic. It is **not** the spectral condition number of the original design matrix.
