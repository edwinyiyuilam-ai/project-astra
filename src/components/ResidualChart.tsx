import type { SolverResult, SatelliteMeasurement } from '../engine/solverTypes';

type Props = { solver: SolverResult; measurements: SatelliteMeasurement[] };

export function ResidualChart({ solver, measurements }: Props) {
  if (!solver.state || solver.residualsKm.length === 0) {
    return <div className="empty-chart">Residuals appear when a valid positioning solution is available.</div>;
  }
  const rows = measurements.map((measurement, index) => ({
    id: measurement.satelliteId,
    residualM: (solver.residualsKm[index] ?? 0) * 1_000,
    isDelayed: measurement.individualDelayKm > 0,
  }));
  const maxAbs = Math.max(0.05, ...rows.map((row) => Math.abs(row.residualM)));
  return (
    <div className="residual-chart" role="img" aria-label="Residual pseudorange errors by satellite in metres">
      {rows.map((row) => {
        const width = Math.abs(row.residualM) / maxAbs * 46;
        const positive = row.residualM >= 0;
        return (
          <div className="residual-row" key={row.id}>
            <span className="residual-id">{row.id}</span>
            <div className="residual-track">
              <span className="residual-zero" />
              <span
                className={`residual-bar ${row.isDelayed ? 'residual-bar-delay' : ''}`}
                style={{ width: `${Math.max(width, Math.abs(row.residualM) > 0.0001 ? 1 : 0)}%`, left: positive ? '50%' : undefined, right: positive ? undefined : '50%' }}
              />
            </div>
            <span className="residual-value">{row.residualM.toFixed(3)} m</span>
          </div>
        );
      })}
      <div className="residual-axis"><span>−</span><span>0</span><span>+</span></div>
    </div>
  );
}
