import { covarianceDiagonalFromQR } from './leastSquares';
import type { DOPValues } from './solverTypes';

export function calculateDOP(r: number[][], permutation: number[], qrDiagonalRatio: number): DOPValues {
  const diagonal = covarianceDiagonalFromQR(r, permutation);
  if (!diagonal || diagonal.length !== 4 || diagonal.some((value) => value < 0)) return null;
  const pdopSquared = diagonal[0] + diagonal[1] + diagonal[2];
  const tdopSquared = diagonal[3];
  const pdop = Math.sqrt(pdopSquared);
  const tdop = Math.sqrt(tdopSquared);
  const gdop = Math.sqrt(pdopSquared + tdopSquared);
  if (![pdop, tdop, gdop].every(Number.isFinite)) return null;
  return { pdop, tdop, gdop, qrDiagonalRatio };
}
