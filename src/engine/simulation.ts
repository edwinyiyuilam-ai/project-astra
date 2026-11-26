import { buildSatellite, distance3D } from './coordinates';
import { createDefaultSatelliteDefinitions, getPresetSatellites } from './satellites';
import { generateMeasurements, microsecondsToRangeKm, rangeKmToMicroseconds } from './pseudorange';
import { solvePositioning } from './gaussNewton';
import type { GeometryPreset, SimulationConfig, SimulationResult, Vector3 } from './solverTypes';
import { DEFAULT_SEED } from './constants';

export const TRUE_RECEIVER_POSITION: Vector3 = { x: 0.24, y: -0.16, z: 0.08 };

export function createDefaultConfig(): SimulationConfig {
  return {
    satelliteCount: 6,
    geometry: 'well',
    satellites: createDefaultSatelliteDefinitions(),
    clockOffsetUs: 0,
    selectedSatelliteId: 'G03',
    delayedSatelliteId: null,
    individualDelayNs: 0,
    noiseMeters: 0,
    seed: DEFAULT_SEED,
  };
}

export function updateGeometryPreset(config: SimulationConfig, geometry: GeometryPreset): SimulationConfig {
  if (geometry === 'custom') return { ...config, geometry };
  return {
    ...config,
    geometry,
    satellites: getPresetSatellites(geometry),
  };
}

export function runSimulation(config: SimulationConfig): SimulationResult {
  const count = Math.max(0, Math.min(config.satelliteCount, config.satellites.length));
  const definitions = config.satellites.slice(0, count);
  let satellites;
  try {
    satellites = definitions.map(buildSatellite);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Satellite configuration is invalid.';
    return {
      truePosition: { ...TRUE_RECEIVER_POSITION },
      satellites: [],
      measurements: [],
      solver: {
        status: 'invalid-input', message, state: null, iterations: [], iterationCount: 0,
        residualsKm: [], residualRmsKm: null, dop: null, qrDiagonalRatio: null,
      },
      errors: { threeDimensionalKm: null, horizontalKm: null, verticalKm: null, clockDifferenceUs: null },
    };
  }

  const measurements = generateMeasurements(satellites, {
    truePosition: TRUE_RECEIVER_POSITION,
    receiverClockOffsetUs: config.clockOffsetUs,
    delayedSatelliteId: config.delayedSatelliteId,
    individualDelayNs: config.individualDelayNs,
    noiseMeters: config.noiseMeters,
    seed: config.seed,
  });

  // Crucial separation: no truth is passed into solvePositioning.
  const solver = solvePositioning({
    satellites,
    pseudorangesKm: measurements.map((measurement) => measurement.measuredPseudorangeKm),
    initialEstimate: { x: 12, y: -8, z: 5, b: 0 },
  });

  const estimated = solver.state;
  const errors = estimated ? {
    threeDimensionalKm: distance3D(estimated, TRUE_RECEIVER_POSITION),
    horizontalKm: Math.hypot(estimated.x - TRUE_RECEIVER_POSITION.x, estimated.y - TRUE_RECEIVER_POSITION.y),
    verticalKm: estimated.z - TRUE_RECEIVER_POSITION.z,
    clockDifferenceUs: rangeKmToMicroseconds(estimated.b - microsecondsToRangeKm(config.clockOffsetUs)),
  } : {
    threeDimensionalKm: null,
    horizontalKm: null,
    verticalKm: null,
    clockDifferenceUs: null,
  };
  return { truePosition: { ...TRUE_RECEIVER_POSITION }, satellites, measurements, solver, errors };
}
