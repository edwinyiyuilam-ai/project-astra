import { EARTH_RADIUS_KM, GPS_ORBITAL_RADIUS_KM } from './constants';
import type { Satellite, SatelliteDefinition, Vector3 } from './solverTypes';

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

/**
 * Convert local azimuth/elevation to a unit direction in East-North-Up.
 * Azimuth is clockwise from North; elevation is above the local horizon.
 */
export function directionFromAzimuthElevation(azimuthDeg: number, elevationDeg: number): Vector3 {
  const azimuth = toRadians(azimuthDeg);
  const elevation = toRadians(elevationDeg);
  return {
    x: Math.cos(elevation) * Math.sin(azimuth),
    y: Math.cos(elevation) * Math.cos(azimuth),
    z: Math.sin(elevation),
  };
}

/** Spherical-Earth surface-to-satellite slant range for a GPS-altitude orbit. */
export function approximateSlantRangeKm(elevationDeg: number): number {
  if (!Number.isFinite(elevationDeg) || elevationDeg < 0 || elevationDeg > 90) {
    throw new RangeError('Elevation must be between 0° and 90°.');
  }
  const elevation = toRadians(elevationDeg);
  const radicand = GPS_ORBITAL_RADIUS_KM ** 2 - EARTH_RADIUS_KM ** 2 * Math.cos(elevation) ** 2;
  return -EARTH_RADIUS_KM * Math.sin(elevation) + Math.sqrt(radicand);
}

/**
 * Create synthetic local ENU satellite coordinates. These are deliberately
 * educational geometry, not broadcast GPS ephemerides or live orbital data.
 */
export function buildSatellite(definition: SatelliteDefinition): Satellite {
  const { id, azimuthDeg, elevationDeg } = definition;
  if (![azimuthDeg, elevationDeg].every(Number.isFinite)) {
    throw new TypeError(`Satellite ${id} has a non-finite direction.`);
  }
  if (elevationDeg < 5 || elevationDeg > 85) {
    throw new RangeError(`Satellite ${id} elevation must be between 5° and 85° in this simulation.`);
  }
  const direction = directionFromAzimuthElevation(azimuthDeg, elevationDeg);
  const slantRangeKm = approximateSlantRangeKm(elevationDeg);
  return {
    ...definition,
    azimuthDeg: ((azimuthDeg % 360) + 360) % 360,
    position: {
      x: direction.x * slantRangeKm,
      y: direction.y * slantRangeKm,
      z: direction.z * slantRangeKm,
    },
    slantRangeKm,
  };
}

export function distance3D(a: Vector3, b: Vector3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

export function vectorNorm3(v: Vector3): number {
  return Math.hypot(v.x, v.y, v.z);
}
