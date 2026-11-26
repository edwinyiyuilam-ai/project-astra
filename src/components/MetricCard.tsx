type Props = { label: string; value: string; unit?: string; detail?: string; accent?: 'blue' | 'violet' | 'orange' | 'green' };

export function MetricCard({ label, value, unit, detail, accent = 'blue' }: Props) {
  return (
    <div className={`metric-card metric-${accent}`}>
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}<span>{unit}</span></div>
      {detail && <div className="metric-detail">{detail}</div>}
    </div>
  );
}
