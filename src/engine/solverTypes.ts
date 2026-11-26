export type Vector3 = { x: number; y: number; z: number };
export type ReceiverState = Vector3 & { b: number };

export type SatelliteDefinition = {
  id: string;
  azimuthDeg: number;
  elevationDeg: number;
};

export type Satellite = SatelliteDefinition & {
  position: Vector3;
  slantRangeKm: number;
};

export type SatelliteMeasurement = {
  satelliteId: string;
  measuredPseudorangeKm: number;
  geometricRangeKm: number;
  commonClockRangeKm: number;
  individualDelayKm: number;
  noiseKm: number;
};

export type SolverIteration = {
  iteration: number;
  state: ReceiverState;
  delta: ReceiverState;
  residualRmsKm: number;
  damping: number;
};

export type SolverStatus = 'converged' | 'insufficient-measurements' | 'rank-deficient' | 'ill-conditioned' | 'non-convergent' | 'invalid-input';

export type DOPValues = {
  pdop: number;
  tdop: number;
  gdop: number;
  qrDiagonalRatio: number;
} | null;

export type SolverResult = {
  status: SolverStatus;
  message: string;
  state: ReceiverState | null;
  iterations: SolverIteration[];
  iterationCount: number;
  residualsKm: number[];
  residualRmsKm: number | null;
  dop: DOPValues;
  qrDiagonalRatio: number | null;
};

export type GeometryPreset = 'well' | 'clustered' | 'custom';

export type SimulationConfig = {
  satelliteCount: number;
  geometry: GeometryPreset;
  satellites: SatelliteDefinition[];
  clockOffsetUs: number;
  selectedSatelliteId: string;
  delayedSatelliteId: string | null;
  individualDelayNs: number;
  noiseMeters: number;
  seed: number;
};

export type SimulationResult = {
  truePosition: Vector3;
  satellites: Satellite[];
  measurements: SatelliteMeasurement[];
  solver: SolverResult;
  errors: {
    threeDimensionalKm: number | null;
    horizontalKm: number | null;
    verticalKm: number | null;
    clockDifferenceUs: number | null;
  };
};
