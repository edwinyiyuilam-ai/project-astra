import type { ReceiverState, Satellite } from './solverTypes';

export function predictedPseudorangeKm(satellite: Satellite, state: ReceiverState): number {
  const dx = state.x - satellite.position.x;
  const dy = state.y - satellite.position.y;
  const dz = state.z - satellite.position.z;
  return Math.hypot(dx, dy, dz) + state.b;
}

/** Row of partial derivatives in [East, North, Up, clock-range] order. */
export function jacobianRow(satellite: Satellite, state: ReceiverState): number[] {
  const dx = state.x - satellite.position.x;
  const dy = state.y - satellite.position.y;
  const dz = state.z - satellite.position.z;
  const distance = Math.hypot(dx, dy, dz);
  if (!(distance > 0) || !Number.isFinite(distance)) {
    throw new RangeError(`Invalid receiver-to-satellite distance for ${satellite.id}.`);
  }
  return [dx / distance, dy / distance, dz / distance, 1];
}

export function buildJacobian(satellites: Satellite[], state: ReceiverState): number[][] {
  return satellites.map((satellite) => jacobianRow(satellite, state));
}
