import { SPEED_OF_LIGHT_KM_S } from './constants';
import { distance3D } from './coordinates';
import type { Satellite, SatelliteMeasurement, Vector3 } from './solverTypes';
import { createGaussianRandom, createSeededRandom } from '../utils/seededRandom';

export type MeasurementGenerationOptions = {
  truePosition: Vector3;
  receiverClockOffsetUs: number;
  delayedSatelliteId: string | null;
  individualDelayNs: number;
  noiseMeters: number;
  seed: number;
};

export const nanosecondsToRangeKm = (nanoseconds: number): number =>
  (nanoseconds * 1e-9 * SPEED_OF_LIGHT_KM_S);

export const microsecondsToRangeKm = (microseconds: number): number =>
  (microseconds * 1e-6 * SPEED_OF_LIGHT_KM_S);

export const rangeKmToMicroseconds = (rangeKm: number): number =>
  (rangeKm / SPEED_OF_LIGHT_KM_S) * 1e6;

export const nanosecondsToMetres = (nanoseconds: number): number =>
  nanoseconds * 1e-9 * SPEED_OF_LIGHT_KM_S * 1_000;

/**
 * Generate synthetic observations from simulation truth. This is the only
 * layer that receives the true receiver position; the solver never does.
 */
export function generateMeasurements(
  satellites: Satellite[],
  options: MeasurementGenerationOptions,
): SatelliteMeasurement[] {
  if (options.noiseMeters < 0 || options.individualDelayNs < 0) {
    throw new RangeError('Noise and individual delay cannot be negative.');
  }
  const gaussian = createGaussianRandom(createSeededRandom(options.seed));
  const commonClockRangeKm = microsecondsToRangeKm(options.receiverClockOffsetUs);
  return satellites.map((satellite) => {
    const geometricRangeKm = distance3D(satellite.position, options.truePosition);
    const individualDelayKm = satellite.id === options.delayedSatelliteId
      ? nanosecondsToRangeKm(options.individualDelayNs)
      : 0;
    const noiseKm = (gaussian() * options.noiseMeters) / 1_000;
    return {
      satelliteId: satellite.id,
      geometricRangeKm,
      commonClockRangeKm,
      individualDelayKm,
      noiseKm,
      measuredPseudorangeKm: geometricRangeKm + commonClockRangeKm + individualDelayKm + noiseKm,
    };
  });
}
