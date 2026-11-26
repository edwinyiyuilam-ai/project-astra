import { MAX_SOLVER_ITERATIONS, POSITION_TOLERANCE_KM, CLOCK_TOLERANCE_KM } from './constants';
import { buildJacobian, predictedPseudorangeKm } from './jacobian';
import { calculateDOP } from './dop';
import { solveLeastSquaresQR } from './leastSquares';
import type {
  ReceiverState,
  Satellite,
  SolverIteration,
  SolverResult,
  SolverStatus,
} from './solverTypes';

export type SolverInput = {
  satellites: Satellite[];
  pseudorangesKm: number[];
  initialEstimate?: ReceiverState;
  maxIterations?: number;
};

const DEFAULT_INITIAL: ReceiverState = { x: 12, y: -8, z: 5, b: 0 };
const QR_DIAGONAL_RATIO_LIMIT = 1e8;

function calculateResiduals(satellites: Satellite[], observations: number[], state: ReceiverState): number[] {
  return satellites.map((satellite, index) => observations[index] - predictedPseudorangeKm(satellite, state));
}

function rms(values: number[]): number {
  if (values.length === 0) return Number.NaN;
  return Math.sqrt(values.reduce((sum, value) => sum + value * value, 0) / values.length);
}

function validState(state: ReceiverState): boolean {
  return [state.x, state.y, state.z, state.b].every(Number.isFinite);
}

function fail(status: SolverStatus, message: string, iterations: SolverIteration[] = []): SolverResult {
  return {
    status,
    message,
    state: null,
    iterations,
    iterationCount: iterations.length,
    residualsKm: [],
    residualRmsKm: null,
    dop: null,
    qrDiagonalRatio: null,
  };
}

/**
 * Iterative nonlinear least-squares GPS positioning.
 * Intentionally accepts only satellite coordinates and pseudoranges—not truth.
 */
export function solvePositioning(input: SolverInput): SolverResult {
  const { satellites, pseudorangesKm } = input;
  const maxIterations = Math.min(MAX_SOLVER_ITERATIONS, Math.max(1, input.maxIterations ?? MAX_SOLVER_ITERATIONS));
  if (!Array.isArray(satellites) || !Array.isArray(pseudorangesKm) ||
      satellites.length !== pseudorangesKm.length ||
      pseudorangesKm.some((value) => !Number.isFinite(value)) ||
      satellites.some((satellite) => ![satellite.position.x, satellite.position.y, satellite.position.z].every(Number.isFinite))) {
    return fail('invalid-input', 'The solver received invalid satellite coordinates or measurements.');
  }
  if (satellites.length < 4) {
    return fail('insufficient-measurements', `At least four usable satellite measurements are required; received ${satellites.length}.`);
  }

  let state: ReceiverState = { ...(input.initialEstimate ?? DEFAULT_INITIAL) };
  if (!validState(state)) return fail('invalid-input', 'The initial receiver estimate contains a non-finite value.');
  const iterations: SolverIteration[] = [];
  let finalFactor: ReturnType<typeof solveLeastSquaresQR> | null = null;
  let converged = false;

  for (let iteration = 0; iteration < maxIterations; iteration += 1) {
    let jacobian: number[][];
    let residuals: number[];
    try {
      jacobian = buildJacobian(satellites, state);
      residuals = calculateResiduals(satellites, pseudorangesKm, state);
    } catch (error) {
      return fail('invalid-input', error instanceof Error ? error.message : 'Invalid model geometry.', iterations);
    }
    if (residuals.some((value) => !Number.isFinite(value))) {
      return fail('invalid-input', 'A residual became non-finite.', iterations);
    }

    const factor = solveLeastSquaresQR(jacobian, residuals);
    finalFactor = factor;
    if (!factor.solution) {
      return fail('rank-deficient', factor.message, iterations);
    }
    if (factor.qrDiagonalRatio > QR_DIAGONAL_RATIO_LIMIT) {
      return fail('ill-conditioned', `Satellite geometry is numerically unstable (QR diagonal ratio ${factor.qrDiagonalRatio.toExponential(2)}; a rough factorisation diagnostic, not a formal matrix condition number).`, iterations);
    }

    const [dx, dy, dz, db] = factor.solution;
    const currentRms = rms(residuals);
    const delta: ReceiverState = { x: dx, y: dy, z: dz, b: db };
    if (!validState(delta)) return fail('invalid-input', 'The solver update contains a non-finite value.', iterations);

    // At a noisy least-squares optimum, floating-point roundoff can make the
    // next residual differ by a few ulps even though the parameter update is
    // already far below the declared stopping tolerances. Stop at that point
    // rather than misclassifying a numerically stationary solution as failure.
    const unscaledPositionStep = Math.hypot(dx, dy, dz);
    if (unscaledPositionStep < POSITION_TOLERANCE_KM && Math.abs(db) < CLOCK_TOLERANCE_KM) {
      iterations.push({
        iteration: iteration + 1,
        state: { ...state },
        delta,
        residualRmsKm: currentRms,
        damping: 0,
      });
      converged = true;
      break;
    }

    // Backtracking line search: retain a step only when the residual norm falls.
    let damping = 1;
    let candidate: ReceiverState = {
      x: state.x + dx,
      y: state.y + dy,
      z: state.z + dz,
      b: state.b + db,
    };
    let candidateRms = rms(calculateResiduals(satellites, pseudorangesKm, candidate));
    while (candidateRms > currentRms && damping > 1 / 128) {
      damping *= 0.5;
      candidate = {
        x: state.x + damping * dx,
        y: state.y + damping * dy,
        z: state.z + damping * dz,
        b: state.b + damping * db,
      };
      candidateRms = rms(calculateResiduals(satellites, pseudorangesKm, candidate));
    }
    if (!Number.isFinite(candidateRms) || candidateRms > currentRms * (1 + 1e-10)) {
      return fail('non-convergent', 'The solver could not find a residual-reducing update.', iterations);
    }

    const appliedDelta: ReceiverState = {
      x: damping * dx,
      y: damping * dy,
      z: damping * dz,
      b: damping * db,
    };
    state = candidate;
    iterations.push({
      iteration: iteration + 1,
      state: { ...state },
      delta: appliedDelta,
      residualRmsKm: candidateRms,
      damping,
    });

    const positionStep = Math.hypot(appliedDelta.x, appliedDelta.y, appliedDelta.z);
    if (positionStep < POSITION_TOLERANCE_KM && Math.abs(appliedDelta.b) < CLOCK_TOLERANCE_KM) {
      converged = true;
      break;
    }
  }

  const finalResiduals = calculateResiduals(satellites, pseudorangesKm, state);
  const finalRms = rms(finalResiduals);
  if (!converged) {
    return {
      ...fail('non-convergent', `The solver did not converge within ${maxIterations} iterations.`, iterations),
      residualsKm: finalResiduals,
      residualRmsKm: finalRms,
      state: null,
    };
  }

  // Re-factor the final Jacobian so DOP reflects the converged geometry.
  const finalJacobian = buildJacobian(satellites, state);
  finalFactor = solveLeastSquaresQR(finalJacobian, new Array(satellites.length).fill(0));
  const dop = finalFactor.solution
    ? calculateDOP(finalFactor.r, finalFactor.permutation, finalFactor.qrDiagonalRatio)
    : null;
  return {
    status: 'converged',
    message: 'The receiver position and clock bias converged using iterative least squares.',
    state: { ...state },
    iterations,
    iterationCount: iterations.length,
    residualsKm: finalResiduals,
    residualRmsKm: finalRms,
    dop,
    qrDiagonalRatio: finalFactor.qrDiagonalRatio,
  };
}
