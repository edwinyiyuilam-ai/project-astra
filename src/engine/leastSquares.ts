export type LeastSquaresResult = {
  solution: number[] | null;
  rank: number;
  qrDiagonalRatio: number;
  permutation: number[];
  r: number[][];
  message: string;
};

const norm = (values: number[]): number => {
  let result = 0;
  for (const value of values) result = Math.hypot(result, value);
  return result;
};

/**
 * Householder QR least-squares solve with column pivoting.
 * This avoids forming AᵀA in the positioning solver.
 */
export function solveLeastSquaresQR(
  matrix: number[][],
  rightHandSide: number[],
  relativeRankTolerance = 1e-12,
): LeastSquaresResult {
  const rowCount = matrix.length;
  const columnCount = matrix[0]?.length ?? 0;
  const empty = (message: string, rank = 0): LeastSquaresResult => ({
    solution: null,
    rank,
    qrDiagonalRatio: Number.POSITIVE_INFINITY,
    permutation: [],
    r: [],
    message,
  });

  if (rowCount === 0 || columnCount === 0 || rowCount < columnCount || rightHandSide.length !== rowCount) {
    return empty('Matrix dimensions are incompatible with a least-squares solution.');
  }
  if (matrix.some((row) => row.length !== columnCount || row.some((v) => !Number.isFinite(v))) ||
      rightHandSide.some((v) => !Number.isFinite(v))) {
    return empty('Matrix contains invalid or non-finite values.');
  }

  const a = matrix.map((row) => [...row]);
  const qtb = [...rightHandSide];
  const permutation = Array.from({ length: columnCount }, (_, index) => index);
  const diagonal: number[] = [];

  for (let k = 0; k < columnCount; k += 1) {
    // Pivot on the largest remaining trailing column norm.
    let pivot = k;
    let pivotNorm = -1;
    for (let j = k; j < columnCount; j += 1) {
      const candidateNorm = norm(a.slice(k).map((row) => row[j]));
      if (candidateNorm > pivotNorm) {
        pivotNorm = candidateNorm;
        pivot = j;
      }
    }
    if (pivot !== k) {
      for (let i = 0; i < rowCount; i += 1) [a[i][k], a[i][pivot]] = [a[i][pivot], a[i][k]];
      [permutation[k], permutation[pivot]] = [permutation[pivot], permutation[k]];
    }

    const x = a.slice(k).map((row) => row[k]);
    const xNorm = norm(x);
    const scale = Math.max(1, ...diagonal.map(Math.abs), xNorm);
    if (!Number.isFinite(xNorm) || xNorm <= relativeRankTolerance * scale) {
      return { ...empty('The design matrix is rank-deficient.', k), permutation };
    }

    const alpha = x[0] >= 0 ? -xNorm : xNorm;
    const v = [...x];
    v[0] -= alpha;
    const vSquared = v.reduce((sum, value) => sum + value * value, 0);
    if (!(vSquared > 0) || !Number.isFinite(vSquared)) {
      return { ...empty('Householder factorisation encountered a singular reflector.', k), permutation };
    }
    const beta = 2 / vSquared;

    for (let j = k; j < columnCount; j += 1) {
      let dot = 0;
      for (let i = k; i < rowCount; i += 1) dot += v[i - k] * a[i][j];
      const factor = beta * dot;
      for (let i = k; i < rowCount; i += 1) a[i][j] -= factor * v[i - k];
    }
    let rhsDot = 0;
    for (let i = k; i < rowCount; i += 1) rhsDot += v[i - k] * qtb[i];
    const rhsFactor = beta * rhsDot;
    for (let i = k; i < rowCount; i += 1) qtb[i] -= rhsFactor * v[i - k];

    a[k][k] = alpha;
    for (let i = k + 1; i < rowCount; i += 1) a[i][k] = 0;
    diagonal.push(Math.abs(alpha));
  }

  const maxDiagonal = Math.max(...diagonal);
  const minDiagonal = Math.min(...diagonal);
  // A rough diagnostic from the pivoted R factor; this is not the spectral condition number.
  const qrDiagonalRatio = minDiagonal > 0 ? maxDiagonal / minDiagonal : Number.POSITIVE_INFINITY;
  const permutedSolution = new Array<number>(columnCount).fill(0);
  for (let i = columnCount - 1; i >= 0; i -= 1) {
    let value = qtb[i];
    for (let j = i + 1; j < columnCount; j += 1) value -= a[i][j] * permutedSolution[j];
    const pivot = a[i][i];
    if (Math.abs(pivot) <= relativeRankTolerance * Math.max(1, maxDiagonal)) {
      return { ...empty('The triangular factor is numerically rank-deficient.', i), permutation };
    }
    permutedSolution[i] = value / pivot;
  }

  const solution = new Array<number>(columnCount).fill(0);
  for (let i = 0; i < columnCount; i += 1) solution[permutation[i]] = permutedSolution[i];
  const r = Array.from({ length: columnCount }, (_, i) =>
    Array.from({ length: columnCount }, (_, j) => (j >= i ? a[i][j] : 0)),
  );
  return {
    solution,
    rank: columnCount,
    qrDiagonalRatio,
    permutation,
    r,
    message: 'Full-rank least-squares solution calculated using pivoted Householder QR.',
  };
}

/** Compute geometry covariance diagonals from the QR factor without AᵀA. */
export function covarianceDiagonalFromQR(r: number[][], permutation: number[]): number[] | null {
  const n = r.length;
  if (n === 0 || permutation.length !== n) return null;
  const inverseR = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let column = 0; column < n; column += 1) {
    for (let i = n - 1; i >= 0; i -= 1) {
      let rhs = i === column ? 1 : 0;
      for (let j = i + 1; j < n; j += 1) rhs -= r[i][j] * inverseR[j][column];
      if (!Number.isFinite(r[i][i]) || Math.abs(r[i][i]) < 1e-15) return null;
      inverseR[i][column] = rhs / r[i][i];
    }
  }
  const permutedDiagonal = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i += 1) {
    // diag(R⁻¹ R⁻ᵀ) is the row-wise squared norm of R⁻¹.
    permutedDiagonal[i] = inverseR[i].reduce((sum, value) => sum + value * value, 0);
  }
  const originalDiagonal = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i += 1) originalDiagonal[permutation[i]] = permutedDiagonal[i];
  return originalDiagonal.every(Number.isFinite) ? originalDiagonal : null;
}
