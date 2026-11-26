import type { GeometryPreset, SatelliteDefinition } from './solverTypes';

const WELL_DISTRIBUTED: SatelliteDefinition[] = [
  { id: 'G01', azimuthDeg: 12, elevationDeg: 63 },
  { id: 'G02', azimuthDeg: 73, elevationDeg: 34 },
  { id: 'G03', azimuthDeg: 139, elevationDeg: 72 },
  { id: 'G04', azimuthDeg: 201, elevationDeg: 27 },
  { id: 'G05', azimuthDeg: 263, elevationDeg: 54 },
  { id: 'G06', azimuthDeg: 326, elevationDeg: 42 },
  { id: 'G07', azimuthDeg: 42, elevationDeg: 19 },
  { id: 'G08', azimuthDeg: 178, elevationDeg: 48 },
];

const CLUSTERED: SatelliteDefinition[] = [
  { id: 'G01', azimuthDeg: 42, elevationDeg: 42 },
  { id: 'G02', azimuthDeg: 45, elevationDeg: 43 },
  { id: 'G03', azimuthDeg: 39, elevationDeg: 41 },
  { id: 'G04', azimuthDeg: 47, elevationDeg: 40 },
  { id: 'G05', azimuthDeg: 43, elevationDeg: 45 },
  { id: 'G06', azimuthDeg: 40, elevationDeg: 44 },
  { id: 'G07', azimuthDeg: 46, elevationDeg: 42 },
  { id: 'G08', azimuthDeg: 44, elevationDeg: 39 },
];

export function getPresetSatellites(preset: Exclude<GeometryPreset, 'custom'>): SatelliteDefinition[] {
  return (preset === 'well' ? WELL_DISTRIBUTED : CLUSTERED).map((satellite) => ({ ...satellite }));
}

export function createDefaultSatelliteDefinitions(): SatelliteDefinition[] {
  return getPresetSatellites('well');
}
