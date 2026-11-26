import { describe, expect, it } from 'vitest';
import { buildSatellite, distance3D } from '../src/engine/coordinates';
import { solvePositioning } from '../src/engine/gaussNewton';
import { solveLeastSquaresQR } from '../src/engine/leastSquares';
import { generateMeasurements, microsecondsToRangeKm, nanosecondsToMetres } from '../src/engine/pseudorange';
import { createDefaultConfig, runSimulation, updateGeometryPreset, TRUE_RECEIVER_POSITION } from '../src/engine/simulation';
import { createDefaultSatelliteDefinitions, getPresetSatellites } from '../src/engine/satellites';
import { GPS_ORBITAL_ALTITUDE_KM, SPEED_OF_LIGHT_KM_S } from '../src/engine/constants';
import { buildJacobian, predictedPseudorangeKm } from '../src/engine/jacobian';
import type { ReceiverState } from '../src/engine/solverTypes';

const truth: ReceiverState = { x: 0.24, y: -0.16, z: 0.08, b: microsecondsToRangeKm(17.5) };
const satellites = createDefaultSatelliteDefinitions().slice(0, 6).map(buildSatellite);

function observe(state: ReceiverState) {
  return satellites.map((satellite) => distance3D(satellite.position, state) + state.b);
}

describe('physical conversions', () => {
  it('uses the exact speed of light for ns-to-range conversion', () => {
    expect(SPEED_OF_LIGHT_KM_S).toBe(299_792.458);
    expect(nanosecondsToMetres(1)).toBeCloseTo(0.299792458, 9);
    expect(nanosecondsToMetres(10)).toBeCloseTo(2.99792458, 8);
    expect(nanosecondsToMetres(100)).toBeCloseTo(29.9792458, 7);
    expect(nanosecondsToMetres(250)).toBeCloseTo(74.9481145, 7);
    expect(nanosecondsToMetres(1_000)).toBeCloseTo(299.792458, 6);
  });

  it('uses the nominal GPS orbital altitude of approximately 20,200 km', () => {
    expect(GPS_ORBITAL_ALTITUDE_KM).toBe(20_200);
  });

  it('converts receiver clock offset to an equivalent range', () => {
    expect(microsecondsToRangeKm(1)).toBeCloseTo(0.299792458, 10);
  });
});

describe('measurement model', () => {
  it('generates a pseudorange with geometric range, common clock, delay and noise', () => {
    const sat = satellites[0];
    const measurements = generateMeasurements([sat], {
      truePosition: TRUE_RECEIVER_POSITION,
      receiverClockOffsetUs: 2,
      delayedSatelliteId: sat.id,
      individualDelayNs: 100,
      noiseMeters: 0,
      seed: 10,
    });
    const measurement = measurements[0];
    expect(measurement.measuredPseudorangeKm).toBeCloseTo(
      measurement.geometricRangeKm + microsecondsToRangeKm(2) + 0.0299792458,
      11,
    );
    expect(measurement.individualDelayKm).toBeCloseTo(0.0299792458, 13);
  });

  it('is deterministic for the same seed and inputs', () => {
    const options = {
      truePosition: TRUE_RECEIVER_POSITION,
      receiverClockOffsetUs: -4.25,
      delayedSatelliteId: 'G03',
      individualDelayNs: 30,
      noiseMeters: 3.5,
      seed: 12345,
    };
    expect(generateMeasurements(satellites, options)).toEqual(generateMeasurements(satellites, options));
  });

  it('changes only the delay-target satellite when a per-satellite delay is added', () => {
    const base = generateMeasurements(satellites, {
      truePosition: TRUE_RECEIVER_POSITION, receiverClockOffsetUs: 0,
      delayedSatelliteId: 'G03', individualDelayNs: 0, noiseMeters: 0, seed: 1,
    });
    const delayed = generateMeasurements(satellites, {
      truePosition: TRUE_RECEIVER_POSITION, receiverClockOffsetUs: 0,
      delayedSatelliteId: 'G03', individualDelayNs: 200, noiseMeters: 0, seed: 1,
    });
    const changed = delayed.map((measurement, index) => measurement.measuredPseudorangeKm - base[index].measuredPseudorangeKm);
    expect(changed.filter((value) => Math.abs(value) > 1e-14)).toHaveLength(1);
    expect(changed[2] * 1_000).toBeCloseTo(nanosecondsToMetres(200), 7);
  });
});

describe('least-squares numerical method', () => {
  it('recovers a known full-rank overdetermined linear solution using pivoted QR', () => {
    const a = [[1, 0], [0, 1], [1, 1], [2, -1]];
    const expected = [3, -2];
    const b = a.map((row) => row[0] * expected[0] + row[1] * expected[1]);
    const solved = solveLeastSquaresQR(a, b);
    expect(solved.rank).toBe(2);
    expect(solved.solution?.[0]).toBeCloseTo(3, 12);
    expect(solved.solution?.[1]).toBeCloseTo(-2, 12);
    expect(solved.qrDiagonalRatio).toBeGreaterThan(0);
  });

  it('detects rank-deficient design matrices', () => {
    const solved = solveLeastSquaresQR([[1, 2], [2, 4], [3, 6]], [1, 2, 3]);
    expect(solved.solution).toBeNull();
    expect(solved.rank).toBeLessThan(2);
  });
});

describe('Jacobian and nonlinear solver', () => {
  it('matches finite-difference derivatives for a satellite pseudorange', () => {
    const state: ReceiverState = { x: 1.2, y: -0.6, z: 0.35, b: 0.4 };
    const h = buildJacobian([satellites[0]], state)[0];
    const eps = 1e-5;
    const perturbed = { ...state, x: state.x + eps };
    const numerical = (predictedPseudorangeKm(satellites[0], perturbed) - predictedPseudorangeKm(satellites[0], state)) / eps;
    expect(h[0]).toBeCloseTo(numerical, 5);
    expect(h[3]).toBe(1);
  });

  it('recovers 3D position and receiver clock bias without seeing the truth', () => {
    const solved = solvePositioning({ satellites, pseudorangesKm: observe(truth) });
    expect(solved.status).toBe('converged');
    expect(solved.state).not.toBeNull();
    expect(solved.state!.x).toBeCloseTo(truth.x, 7);
    expect(solved.state!.y).toBeCloseTo(truth.y, 7);
    expect(solved.state!.z).toBeCloseTo(truth.z, 7);
    expect(solved.state!.b).toBeCloseTo(truth.b, 7);
    expect(solved.dop).not.toBeNull();
    expect(solved.iterationCount).toBeGreaterThan(0);
  });

  it('requires at least four satellite measurements for the four-unknown model', () => {
    const solved = solvePositioning({ satellites: satellites.slice(0, 3), pseudorangesKm: observe(truth).slice(0, 3) });
    expect(solved.status).toBe('insufficient-measurements');
    expect(solved.state).toBeNull();
  });

  it('rejects a constellation with identical satellite directions', () => {
    const degenerate = satellites.map((satellite) => buildSatellite({
      id: satellite.id,
      azimuthDeg: 42,
      elevationDeg: 42,
    }));
    const observations = degenerate.map((satellite) => distance3D(satellite.position, truth) + truth.b);
    const solved = solvePositioning({ satellites: degenerate, pseudorangesKm: observations });
    expect(solved.status).toBe('rank-deficient');
    expect(solved.state).toBeNull();
  });

  it('does not invent a solution for invalid measurements', () => {
    const solved = solvePositioning({ satellites, pseudorangesKm: [NaN, 1, 2, 3, 4, 5] });
    expect(solved.status).toBe('invalid-input');
    expect(solved.state).toBeNull();
  });
});

describe('integrated simulation acceptance checks', () => {
  it('creates a fully defaulted configuration for the reset action', () => {
    const reset = createDefaultConfig();
    expect(reset.satelliteCount).toBe(6);
    expect(reset.geometry).toBe('well');
    expect(reset.selectedSatelliteId).toBe('G03');
    expect(reset.delayedSatelliteId).toBeNull();
    expect(reset.individualDelayNs).toBe(0);
    expect(reset.clockOffsetUs).toBe(0);
    expect(reset.noiseMeters).toBe(0);
    expect(reset.seed).toBe(createDefaultConfig().seed);
  });
  it('solves the default ideal scenario and reports a small error', () => {
    const result = runSimulation(createDefaultConfig());
    expect(result.solver.status).toBe('converged');
    expect(result.errors.threeDimensionalKm).not.toBeNull();
    expect(result.errors.threeDimensionalKm!).toBeLessThan(1e-6);
  });

  it('estimates a changed shared receiver clock without moving the recovered position', () => {
    const baseConfig = createDefaultConfig();
    const clockedConfig = { ...baseConfig, clockOffsetUs: 37.5 };
    const base = runSimulation(baseConfig);
    const clocked = runSimulation(clockedConfig);
    expect(clocked.solver.status).toBe('converged');
    expect(clocked.solver.state!.x).toBeCloseTo(base.solver.state!.x, 6);
    expect(clocked.solver.state!.y).toBeCloseTo(base.solver.state!.y, 6);
    expect(clocked.solver.state!.z).toBeCloseTo(base.solver.state!.z, 6);
    expect(clocked.solver.state!.b).toBeCloseTo(microsecondsToRangeKm(37.5), 6);
  });

  it('changes the calculated position when one satellite is delayed', () => {
    const config = createDefaultConfig();
    const base = runSimulation(config);
    const delayed = runSimulation({ ...config, delayedSatelliteId: 'G03', individualDelayNs: 250 });
    expect(delayed.solver.status).toBe('converged');
    expect(delayed.errors.threeDimensionalKm!).toBeGreaterThan(base.errors.threeDimensionalKm!);
    const selectedMeasurement = delayed.measurements.find((measurement) => measurement.satelliteId === 'G03')!;
    expect(selectedMeasurement.individualDelayKm * 1_000).toBeCloseTo(74.9481145, 6);
    expect(selectedMeasurement.individualDelayKm).toBeGreaterThan(0);
  });


  it('keeps an applied delay bound to its target satellite when selection changes or the target is hidden', () => {
    const config = createDefaultConfig();
    const targeted = { ...config, selectedSatelliteId: 'G03', delayedSatelliteId: 'G03', individualDelayNs: 250 };
    const selectionChanged = { ...targeted, selectedSatelliteId: 'G02' };
    const hiddenTarget = { ...selectionChanged, satelliteCount: 2 };

    const targetedResult = runSimulation(targeted);
    const changedSelectionResult = runSimulation(selectionChanged);
    const hiddenTargetResult = runSimulation(hiddenTarget);

    expect(targetedResult.measurements.find((m) => m.satelliteId === 'G03')?.individualDelayKm).toBeGreaterThan(0);
    expect(changedSelectionResult.measurements.find((m) => m.satelliteId === 'G03')?.individualDelayKm).toBeGreaterThan(0);
    expect(changedSelectionResult.measurements.find((m) => m.satelliteId === 'G02')?.individualDelayKm).toBe(0);
    expect(hiddenTargetResult.measurements).toHaveLength(2);
    expect(hiddenTargetResult.measurements.every((m) => m.individualDelayKm === 0)).toBe(true);
    const restoredTarget = runSimulation({ ...hiddenTarget, satelliteCount: 6 });
    expect(restoredTarget.measurements.find((m) => m.satelliteId === 'G03')?.individualDelayKm).toBeGreaterThan(0);
  });

  it('computes weaker geometry for a clustered constellation', () => {
    const base = createDefaultConfig();
    const well = runSimulation(base);
    const clusteredConfig = updateGeometryPreset(base, 'clustered');
    const clustered = runSimulation(clusteredConfig);
    expect(well.solver.dop).not.toBeNull();
    expect(clustered.solver.dop).not.toBeNull();
    expect(clustered.solver.dop!.pdop).toBeGreaterThan(well.solver.dop!.pdop);
  });

  it('provides deterministic measurements for a fixed scenario seed', () => {
    const config = { ...createDefaultConfig(), noiseMeters: 2.5, seed: 4567 };
    const a = runSimulation(config);
    const b = runSimulation(config);
    expect(a.measurements).toEqual(b.measurements);
    expect(a.solver.state).toEqual(b.solver.state);
  });

  it('converges to a least-squares estimate when seeded measurement noise is present', () => {
    const result = runSimulation({ ...createDefaultConfig(), noiseMeters: 5, seed: 13 });
    expect(result.solver.status).toBe('converged');
    expect(result.solver.residualRmsKm).not.toBeNull();
    expect(result.errors.threeDimensionalKm).toBeGreaterThan(0);
  });

  it('uses the default six satellites and exposes an eight-satellite synthetic set', () => {
    expect(createDefaultConfig().satelliteCount).toBe(6);
    expect(getPresetSatellites('well')).toHaveLength(8);
  });
});
