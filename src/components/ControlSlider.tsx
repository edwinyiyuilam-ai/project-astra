type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  hint?: string;
  onChange: (value: number) => void;
};

export function ControlSlider({ label, value, min, max, step, suffix = '', hint, onChange }: Props) {
  return (
    <label className="control-slider">
      <span className="control-heading"><span>{label}</span><strong>{Number(value.toFixed(3))}{suffix}</strong></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
      {hint && <span className="control-hint">{hint}</span>}
    </label>
  );
}
