import type { Satellite } from '../engine/solverTypes';

type Props = {
  satellites: Satellite[];
  selectedSatelliteId: string;
  delayedSatelliteId: string;
  onSelectSatellite: (satelliteId: string) => void;
};

export function SatelliteSkyView({ satellites, selectedSatelliteId, delayedSatelliteId, onSelectSatellite }: Props) {
  const center = 180;
  const horizon = 132;
  const pointFor = (azimuthDeg: number, elevationDeg: number) => {
    const angle = (azimuthDeg * Math.PI) / 180;
    const radius = horizon * (90 - elevationDeg) / 90;
    return { x: center + Math.sin(angle) * radius, y: center - Math.cos(angle) * radius };
  };
  return (
    <div className="sky-wrap">
      <svg className="sky-svg" viewBox="0 0 360 360" role="group" aria-label="Synthetic GPS satellite sky plot, with the receiver at the centre and satellites positioned by azimuth and elevation.">
        <defs>
          <radialGradient id="skyFill" cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#102c4d" stopOpacity=".32" />
            <stop offset="100%" stopColor="#091525" stopOpacity=".08" />
          </radialGradient>
        </defs>
        <circle cx={center} cy={center} r={horizon} fill="url(#skyFill)" stroke="rgba(121,174,224,.28)" strokeWidth="1.2" />
        <circle cx={center} cy={center} r={horizon * .72} fill="none" stroke="rgba(121,174,224,.15)" strokeDasharray="3 5" />
        <circle cx={center} cy={center} r={horizon * .42} fill="none" stroke="rgba(121,174,224,.15)" strokeDasharray="3 5" />
        <line x1={center - horizon} y1={center} x2={center + horizon} y2={center} stroke="rgba(121,174,224,.13)" />
        <line x1={center} y1={center - horizon} x2={center} y2={center + horizon} stroke="rgba(121,174,224,.13)" />
        <text x="180" y="27" textAnchor="middle" className="sky-direction">N</text>
        <text x="333" y="184" textAnchor="middle" className="sky-direction">E</text>
        <text x="180" y="347" textAnchor="middle" className="sky-direction">S</text>
        <text x="27" y="184" textAnchor="middle" className="sky-direction">W</text>
        {satellites.map((satellite) => {
          const point = pointFor(satellite.azimuthDeg, satellite.elevationDeg);
          const selected = satellite.id === selectedSatelliteId;
          const delayed = satellite.id === delayedSatelliteId;
          return (
            <g
              key={satellite.id}
              className="satellite-hit-target"
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              aria-label={`${satellite.id}, azimuth ${satellite.azimuthDeg} degrees, elevation ${satellite.elevationDeg} degrees. ${selected ? 'Currently selected.' : 'Select to edit this satellite.'}`}
              onClick={() => onSelectSatellite(satellite.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelectSatellite(satellite.id);
                }
              }}
            >
              <title>{`${satellite.id} · azimuth ${satellite.azimuthDeg}° · elevation ${satellite.elevationDeg}°`}</title>
              <line x1={center} y1={center} x2={point.x} y2={point.y} stroke={delayed ? '#f59e72' : selected ? '#5dd6ff' : 'rgba(88,173,222,.42)'} strokeWidth={selected || delayed ? 1.8 : 1} strokeDasharray={delayed ? '4 4' : undefined} />
              <circle className="satellite-focus-ring" cx={point.x} cy={point.y} r="15" fill="none" stroke="#71ddff" strokeWidth="2" />
              <circle cx={point.x} cy={point.y} r="13" fill="transparent" />
              {selected && <circle cx={point.x} cy={point.y} r="15" fill="none" stroke="#71ddff" strokeOpacity=".45" strokeWidth="1.5" />}
              <circle cx={point.x} cy={point.y} r={selected ? 7 : 5.5} fill={delayed ? '#f59e72' : selected ? '#78ddff' : '#9dbce2'} stroke="#07111f" strokeWidth="2" />
              <text x={point.x} y={point.y - 11} textAnchor="middle" className={`sky-label ${delayed ? 'sky-label-delay' : ''}`}>{satellite.id}</text>
            </g>
          );
        })}
        <circle cx={center} cy={center} r="12" fill="#0a1728" stroke="#72d8ff" strokeWidth="1.8" />
        <circle cx={center} cy={center} r="3.2" fill="#72d8ff" />
        <text x={center} y={center + 27} textAnchor="middle" className="receiver-label">YOU</text>
      </svg>
      <div className="sky-legend">
        <span><i className="legend-dot legend-normal" /> Satellite</span>
        <span><i className="legend-dot legend-selected" /> Selected</span>
        <span><i className="legend-dot legend-delay" /> Delayed signal</span>
      </div>
      <p className="tiny-note">Synthetic sky geometry · azimuth and elevation are adjustable</p>
    </div>
  );
}
