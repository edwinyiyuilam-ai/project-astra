import { useMemo, useState } from 'react';
import { GPS_ORBITAL_ALTITUDE_KM } from '../engine/constants';
import { ControlSlider } from '../components/ControlSlider';
import { MetricCard } from '../components/MetricCard';
import { ResidualChart } from '../components/ResidualChart';
import { SatelliteSkyView } from '../components/SatelliteSkyView';
import { buildJacobian } from '../engine/jacobian';
import { microsecondsToRangeKm, nanosecondsToMetres, rangeKmToMicroseconds } from '../engine/pseudorange';
import { createDefaultConfig, runSimulation, updateGeometryPreset } from '../engine/simulation';
import type { GeometryPreset, SimulationConfig } from '../engine/solverTypes';

const formatMetres = (km: number | null, digits = 2) => km === null ? '—' : `${(km * 1_000).toFixed(digits)}`;
const formatSigned = (value: number, digits = 2) => `${value >= 0 ? '+' : ''}${value.toFixed(digits)}`;

export default function App() {
  const [config, setConfig] = useState<SimulationConfig>(createDefaultConfig);
  const [timingNs, setTimingNs] = useState(250);
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [onboardingStep, setOnboardingStep] = useState(0);
  const [recomputeKey, setRecomputeKey] = useState(0);
  const result = useMemo(() => runSimulation(config), [config, recomputeKey]);
  const visibleSatelliteDefinitions = config.satellites.slice(0, config.satelliteCount);
  const selectedSatellite = visibleSatelliteDefinitions.find((satellite) => satellite.id === config.selectedSatelliteId) ?? visibleSatelliteDefinitions[0];
  const selectedIndex = result.satellites.findIndex((satellite) => satellite.id === config.selectedSatelliteId);
  const selectedMeasurement = result.measurements[selectedIndex];
  const estimated = result.solver.state;
  const jacobian = estimated && result.satellites.length >= 4 ? buildJacobian(result.satellites, estimated) : [];
  const actualClockRangeKm = microsecondsToRangeKm(config.clockOffsetUs);
  const delayTargetVisible = config.delayedSatelliteId !== null && result.satellites.some((satellite) => satellite.id === config.delayedSatelliteId);
  const delayControlTarget = config.delayedSatelliteId ?? config.selectedSatelliteId;
  const estimatedClockUs = estimated ? rangeKmToMicroseconds(estimated.b) : null;

  const set = (patch: Partial<SimulationConfig>) => setConfig((current) => ({ ...current, ...patch }));
  const changeGeometry = (geometry: GeometryPreset) => setConfig((current) => updateGeometryPreset(current, geometry));
  const changeSatelliteCount = (count: number) => setConfig((current) => {
    const visible = current.satellites.slice(0, count);
    const selectionIsVisible = visible.some((satellite) => satellite.id === current.selectedSatelliteId);
    return {
      ...current,
      satelliteCount: count,
      selectedSatelliteId: selectionIsVisible ? current.selectedSatelliteId : (visible[visible.length - 1]?.id ?? current.selectedSatelliteId),
    };
  });
  const changeSatellite = (field: 'azimuthDeg' | 'elevationDeg', value: number) => {
    setConfig((current) => ({
      ...current,
      geometry: 'custom',
      satellites: current.satellites.map((satellite) => satellite.id === current.selectedSatelliteId
        ? { ...satellite, [field]: value }
        : satellite),
    }));
  };
  const reset = () => {
    setConfig(createDefaultConfig());
    setTimingNs(250);
    setRecomputeKey((key) => key + 1);
  };
  const useClockDemo = () => set({ clockOffsetUs: 24, delayedSatelliteId: null, individualDelayNs: 0 });
  const useDelayDemo = () => {
    const targetId = selectedSatellite?.id ?? 'G01';
    setTimingNs(250);
    set({ selectedSatelliteId: targetId, delayedSatelliteId: targetId, individualDelayNs: 250 });
  };
  const applyTimingDelay = () => {
    if (!selectedSatellite) return;
    set({ individualDelayNs: timingNs, delayedSatelliteId: timingNs > 0 ? selectedSatellite.id : null });
  };
  const randomiseNoise = () => set({ seed: config.seed + 1 });

  const solverStatus = result.solver.status;
  const statusLabel = solverStatus === 'converged' ? 'POSITION SOLVED' : solverStatus.replaceAll('-', ' ').toUpperCase();
  const statusTone = solverStatus === 'converged' ? 'good' : solverStatus === 'ill-conditioned' || solverStatus === 'rank-deficient' ? 'warning' : 'bad';
  const timingDistanceM = nanosecondsToMetres(timingNs);
  const appliedDelayDistanceM = nanosecondsToMetres(config.individualDelayNs);

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Where am I home"><span className="brand-mark">◎</span><span>ASTRA <i>LAB</i></span></a>
        <nav className="topnav" aria-label="Main navigation">
          <a href="#simulator">Simulator</a>
          <a href="#experiments">Experiments</a>
          <a href="#algorithm">Inside the algorithm</a>
        </nav>
        <div className="topbar-status"><span className="status-pulse" /> BROWSER-BASED MODEL</div>
      </header>

      <main id="top">
        <section className="hero-section">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> UNVEILING TECHNOLOGY / 01</div>
            <h1>WHERE <span>AM I?</span></h1>
            <p className="hero-subtitle">The Mathematics Behind GPS</p>
            <p className="hero-description">Every day, your phone calculates where you are. But satellites never send your coordinates. Your receiver works them out from the timing of signals travelling through space.</p>
            <div className="hero-actions">
              <a className="primary-button" href="#simulator">START THE SIMULATION <span>↘</span></a>
              <span className="hero-runtime"><span className="mini-dot" /> INTERACTIVE SCIENTIFIC MODEL</span>
            </div>
          </div>
          <div className="hero-graphic" aria-hidden="true">
            <div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit orbit-three" />
            <div className="hero-earth"><div className="earth-grid" /><div className="earth-core" /></div>
            <div className="hero-sat sat-one"><span>G01</span><b>✣</b></div>
            <div className="hero-sat sat-two"><span>G04</span><b>✣</b></div>
            <div className="hero-sat sat-three"><span>G06</span><b>✣</b></div>
            <div className="hero-signal signal-one" /><div className="hero-signal signal-two" /><div className="hero-signal signal-three" />
            <div className="hero-caption"><span>{GPS_ORBITAL_ALTITUDE_KM.toLocaleString('en-US')} KM</span><i>APPROX. ORBITAL ALTITUDE</i></div>
          </div>
          <div className="hero-bottomline"><span>01 / THE SIGNAL</span><span>02 / THE UNKNOWN</span><span>03 / THE SOLUTION</span></div>
        </section>

        <section className="discovery-strip" aria-label="Three GPS concepts">
          <div className="discovery-item"><span className="discovery-number">01</span><div><strong>Signals are timed</strong><p>Satellites transmit signals with precise timing information.</p></div></div>
          <div className="discovery-item"><span className="discovery-number">02</span><div><strong>Distances are inferred</strong><p>Your receiver turns apparent travel times into pseudoranges.</p></div></div>
          <div className="discovery-item"><span className="discovery-number">03</span><div><strong>Position is calculated</strong><p>Four unknowns are solved from multiple satellite measurements.</p></div></div>
        </section>

        <section className="timing-section panel" aria-labelledby="timing-experiment-title">
          <div className="timing-copy">
            <div className="eyebrow">LIVE EXPERIMENT / SIGNAL TIMING</div>
            <h2 id="timing-experiment-title">Can you fool GPS<span>?</span></h2>
            <p>Move the slider to change the signal timing error. Then apply that exact delay to the selected satellite and watch the pseudorange and calculated position update.</p>
            <ControlSlider label="Extra signal delay" value={timingNs} min={0} max={1_000} step={1} suffix=" ns" onChange={setTimingNs} />
            <div className="timing-target">TARGET SATELLITE <strong>{selectedSatellite?.id ?? 'Unavailable'}</strong></div>
            <div className="timing-state-row" aria-live="polite">
              <span className="timing-preview-state"><b>PREVIEW</b> {timingNs} ns · not applied</span>
              <span className={config.individualDelayNs > 0 ? 'timing-applied-state is-applied' : 'timing-applied-state'}>
                <b>APPLIED</b> {config.individualDelayNs} ns {config.delayedSatelliteId ? `to ${config.delayedSatelliteId}` : '· none'}
                {config.individualDelayNs > 0 && !delayTargetVisible ? ' · paused (satellite not visible)' : ''}
              </span>
            </div>
            <button className="experiment-button timing-apply" onClick={applyTimingDelay} disabled={!selectedSatellite}>APPLY {timingNs} NS TO {selectedSatellite?.id ?? 'SATELLITE'} ↗</button>
          </div>
          <div className="timing-result">
            <span>ADDED APPARENT RANGE</span>
            <strong>{timingDistanceM.toFixed(3)}<i>m</i></strong>
            <div className="timing-equation">d = c × Δt</div>
            <div className="timing-reference"><span>1 ns <b>0.300 m</b></span><span>100 ns <b>29.979 m</b></span><span>1 µs <b>299.792 m</b></span></div>
            <p className="timing-applied-note">Only the applied value changes a pseudorange. The preview is a calculation until you press Apply. An applied delay stays attached to its original satellite; if that satellite is hidden, the delay pauses rather than moving to another signal.</p>
          </div>
        </section>

        {showOnboarding && (
          <section className="onboarding panel" aria-label="Quick introduction">
            <div className="onboarding-top"><div><div className="eyebrow">A 2-MINUTE DISCOVERY</div><h2>{['Follow a signal.', 'Change the timing.', 'Watch the maths work.'][onboardingStep]}</h2></div><button className="text-button" onClick={() => setShowOnboarding(false)}>SKIP INTRO ×</button></div>
            <div className="onboarding-progress"><span style={{ width: `${(onboardingStep + 1) * 33.333}%` }} /></div>
            <p>{[
              'Select any satellite directly in the sky plot or use the visible-satellite list. Its direction determines how strongly it constrains your position.',
              'Apply a delay to one satellite. The measured pseudorange changes, even though the satellite and receiver have not moved.',
              'The solver adjusts East, North, Up and the receiver clock bias until the measurements fit as closely as possible.',
            ][onboardingStep]}</p>
            <div className="onboarding-footer"><span>DISCOVERY {onboardingStep + 1} / 3</span><button className="small-button" onClick={() => onboardingStep === 2 ? setShowOnboarding(false) : setOnboardingStep((step) => step + 1)}>{onboardingStep === 2 ? 'EXPLORE THE SIMULATION' : 'NEXT DISCOVERY →'}</button></div>
          </section>
        )}

        <section id="simulator" className="section-block">
          <div className="section-heading">
            <div><div className="eyebrow">LIVE COMPUTATION / 01</div><h2>The positioning lab<span>.</span></h2><p>Change the signals, geometry or receiver clock. Every result below is recalculated by the positioning engine.</p></div>
            <div className={`solver-badge ${statusTone}`}><span className="badge-dot" /> {statusLabel}</div>
          </div>

          <div className="dashboard-grid">
            <section className="panel sky-panel">
              <div className="panel-heading"><div><span className="panel-kicker">CONSTELLATION / VIEW 01</span><h3>Satellite sky plot</h3></div><span className="live-tag">{result.satellites.length} VISIBLE</span></div>
              {result.satellites.length > 0 ? <SatelliteSkyView satellites={result.satellites} selectedSatelliteId={config.selectedSatelliteId} delayedSatelliteId={config.individualDelayNs > 0 && delayTargetVisible ? (config.delayedSatelliteId ?? '') : ''} onSelectSatellite={(satelliteId) => set({ selectedSatelliteId: satelliteId })} /> : <div className="empty-chart">Satellite configuration is invalid.</div>}
              <div className="sky-summary"><span>LOCAL ENU FRAME</span><span>HORIZON → CENTRE = HIGHER ELEVATION</span></div>
            </section>

            <section className="panel result-panel">
              <div className="panel-heading"><div><span className="panel-kicker">RECEIVER / SOLUTION 02</span><h3>Your calculated position</h3></div><span className="panel-icon">⌖</span></div>
              {estimated ? (
                <>
                  <div className="coordinate-readout">
                    <div><span>EAST</span><strong>{formatMetres(estimated.x, 1)}<i>m</i></strong></div>
                    <div><span>NORTH</span><strong>{formatMetres(estimated.y, 1)}<i>m</i></strong></div>
                    <div><span>UP</span><strong>{formatMetres(estimated.z, 1)}<i>m</i></strong></div>
                  </div>
                  <div className="truth-comparison">
                    <div className="truth-line"><span>SIMULATION TRUTH</span><strong>E {formatMetres(result.truePosition.x, 2)} · N {formatMetres(result.truePosition.y, 2)} · U {formatMetres(result.truePosition.z, 2)} m</strong></div>
                    <div className="truth-line"><span>3D POSITION ERROR</span><strong className="accent-value">{formatMetres(result.errors.threeDimensionalKm, 3)} m</strong></div>
                  </div>
                </>
              ) : (
                <div className="solver-empty"><span>!</span><strong>No valid position solution</strong><p>{result.solver.message}</p></div>
              )}
              <div className="metric-grid">
                <MetricCard label="HORIZONTAL ERROR" value={formatMetres(result.errors.horizontalKm, 3)} unit="m" accent="blue" />
                <MetricCard label="VERTICAL ERROR" value={result.errors.verticalKm === null ? '—' : formatSigned(result.errors.verticalKm * 1_000, 3)} unit="m" accent="violet" />
                <MetricCard label="ESTIMATED CLOCK" value={estimatedClockUs === null ? '—' : formatSigned(estimatedClockUs, 4)} unit="µs" accent="orange" />
                <MetricCard label="SOLVER ITERATIONS" value={String(result.solver.iterationCount)} detail={result.solver.status === 'converged' ? 'Converged' : 'Not converged'} accent="green" />
              </div>
            </section>

            <section className="panel controls-panel">
              <div className="panel-heading"><div><span className="panel-kicker">INPUTS / CONTROL 03</span><h3>Shape the signal</h3></div><div className="control-header-actions"><button className="text-button" onClick={() => setRecomputeKey((key) => key + 1)}>↻ RECOMPUTE</button><button className="text-button" onClick={reset}>↺ RESET</button></div></div>
              <div className="control-group">
                <div className="control-label-row"><span>Satellite count</span><strong>{config.satelliteCount} / 8</strong></div>
                <input aria-label="Satellite count" type="range" min="3" max="8" step="1" value={config.satelliteCount} onChange={(event) => changeSatelliteCount(Number(event.target.value))} />
                <div className="range-ends"><span>3 satellites</span><span>8 satellites</span></div>
              </div>
              <div className="control-group">
                <span className="control-label">SATELLITE GEOMETRY</span>
                <div className="segmented">
                  <button className={config.geometry === 'well' ? 'active' : ''} onClick={() => changeGeometry('well')}>Well spread</button>
                  <button className={config.geometry === 'clustered' ? 'active' : ''} onClick={() => changeGeometry('clustered')}>Clustered</button>
                  <button className={config.geometry === 'custom' ? 'active' : ''} onClick={() => changeGeometry('custom')}>Custom</button>
                </div>
              </div>
              <div className="control-group">
                <label className="control-label" htmlFor="satellite-select">EDIT A SATELLITE</label>
                <select id="satellite-select" value={config.selectedSatelliteId} onChange={(event) => set({ selectedSatelliteId: event.target.value })}>
                  {result.satellites.map((satellite) => <option value={satellite.id} key={satellite.id}>{satellite.id}</option>)}
                </select>
                {selectedSatellite && <div className="satellite-controls">
                  <ControlSlider label="Azimuth" value={selectedSatellite.azimuthDeg} min={0} max={359} step={1} suffix="°" onChange={(value) => changeSatellite('azimuthDeg', value)} />
                  <ControlSlider label="Elevation" value={selectedSatellite.elevationDeg} min={5} max={85} step={1} suffix="°" onChange={(value) => changeSatellite('elevationDeg', value)} />
                </div>}
              </div>
              <div className="control-divider" />
              <ControlSlider label="Receiver clock offset" value={config.clockOffsetUs} min={-100} max={100} step={0.5} suffix=" µs" hint="A shared timing offset affecting every pseudorange." onChange={(value) => set({ clockOffsetUs: value })} />
              <ControlSlider label={`Applied delay on ${delayControlTarget}`} value={config.individualDelayNs} min={0} max={1_000} step={5} suffix=" ns" hint={config.delayedSatelliteId && !delayTargetVisible ? `This delay remains assigned to ${config.delayedSatelliteId}; it is paused while that satellite is hidden.` : 'Changes the applied signal delay on its assigned satellite. Changing the selected satellite will not transfer it.'} onChange={(value) => set({ individualDelayNs: value, delayedSatelliteId: value > 0 ? (config.delayedSatelliteId ?? config.selectedSatelliteId) : null })} />
              <ControlSlider label="Measurement noise (σ)" value={config.noiseMeters} min={0} max={50} step={0.5} suffix=" m" hint="Seeded, repeatable Gaussian measurement noise." onChange={(value) => set({ noiseMeters: value })} />
              <div className="control-footer"><span>SEED {config.seed}</span><button className="small-button" onClick={randomiseNoise}>RE-SAMPLE NOISE ↗</button></div>
            </section>

            <section className="panel measurements-panel">
              <div className="panel-heading"><div><span className="panel-kicker">OBSERVATIONS / DATA 04</span><h3>Signal measurements</h3></div><span className="measurement-unit">km</span></div>
              <div className="table-scroll"><table className="data-table"><thead><tr><th>SV</th><th>Geometric</th><th>Pseudorange</th><th>Residual</th></tr></thead><tbody>
                {result.measurements.map((measurement, index) => <tr key={measurement.satelliteId} className={measurement.individualDelayKm > 0 ? 'delayed-row' : ''}>
                  <td><span className="sat-table-id">{measurement.satelliteId}</span>{measurement.individualDelayKm > 0 && <i className="delay-indicator" title="Extra delay applied">!</i>}</td>
                  <td>{measurement.geometricRangeKm.toFixed(3)}</td>
                  <td>{measurement.measuredPseudorangeKm.toFixed(3)}</td>
                  <td>{result.solver.state ? `${(result.solver.residualsKm[index] * 1_000).toFixed(3)} m` : '—'}</td>
                </tr>)}
              </tbody></table></div>
              <p className="table-note">Pseudorange = geometric range + receiver clock bias + individual delay + noise.</p>
              {selectedMeasurement && <div className="selected-measurement"><div><span>SELECTED SIGNAL / {selectedMeasurement.satelliteId}</span><strong>{selectedMeasurement.measuredPseudorangeKm.toFixed(6)} km</strong></div><span>Added delay: {(selectedMeasurement.individualDelayKm * 1_000).toFixed(6)} m</span></div>}
            </section>

            <section className="panel diagnostics-panel">
              <div className="panel-heading"><div><span className="panel-kicker">FIT QUALITY / DIAGNOSTIC 05</span><h3>Residual pattern</h3></div><span className="panel-icon">⌁</span></div>
              <ResidualChart solver={result.solver} measurements={result.measurements} />
              <div className="diagnostic-footer">
                <div><span>RESIDUAL RMS</span><strong>{result.solver.residualRmsKm === null ? '—' : `${(result.solver.residualRmsKm * 1_000).toFixed(4)} m`}</strong></div>
                <div><span>POSITION GEOMETRY / PDOP</span><strong>{result.solver.dop ? result.solver.dop.pdop.toFixed(3) : 'Unavailable'}</strong></div>
              </div>
            </section>
          </div>
          <div className={`solver-message ${statusTone}`}><span className="message-mark">{solverStatus === 'converged' ? '✓' : '!'}</span><div><strong>{statusLabel}</strong><p>{result.solver.message}</p></div><span className="solver-method">GAUSS–NEWTON · PIVOTED HOUSEHOLDER QR</span></div>
        </section>

        <section id="experiments" className="section-block experiments-section">
          <div className="section-heading"><div><div className="eyebrow">CONTROLLED DISCOVERIES / 02</div><h2>Challenge the system<span>.</span></h2><p>Three experiments reveal why timing, clock synchronisation and satellite geometry matter.</p></div></div>
          <div className="experiment-grid">
            <article className="experiment-card experiment-orange">
              <div className="experiment-index">EXPERIMENT 01 / SIGNAL INTEGRITY</div><div className="experiment-symbol">↯</div>
              <h3>Can you fool GPS?</h3><p>Give one satellite a delayed signal. The receiver interprets that signal as a longer apparent distance, and the calculated position can shift.</p>
              <div className="experiment-value"><span>EXTRA RANGE FROM CURRENT DELAY</span><strong>{appliedDelayDistanceM.toFixed(3)} <i>m</i></strong></div>
              <button className="experiment-button" onClick={useDelayDemo}>APPLY 250 NS DELAY ↗</button>
              <p className="experiment-footnote">Applied to {config.delayedSatelliteId ?? 'no satellite'}{config.individualDelayNs > 0 && !delayTargetVisible ? ' · paused while target is hidden' : ''}. Preview values are not included in the calculation.</p>
              <button className="subtle-button" onClick={() => set({ individualDelayNs: 0, delayedSatelliteId: null })}>Clear added delay</button>
            </article>
            <article className="experiment-card experiment-blue">
              <div className="experiment-index">EXPERIMENT 02 / CLOCK BIAS</div><div className="experiment-symbol">◷</div>
              <h3>Your clock isn't perfect.</h3><p>Shift the receiver clock. Every pseudorange moves together. The solver must estimate this shared error as a fourth unknown.</p>
              <div className="experiment-value"><span>COMMON RANGE OFFSET</span><strong>{(actualClockRangeKm * 1_000).toFixed(1)} <i>m</i></strong></div>
              <div className="experiment-clock-line"><span>TRUE CLOCK</span><strong>{formatSigned(config.clockOffsetUs, 2)} µs</strong><span>ESTIMATED</span><strong>{estimatedClockUs === null ? '—' : `${formatSigned(estimatedClockUs, 2)} µs`}</strong><span>DIFFERENCE</span><strong>{result.errors.clockDifferenceUs === null ? '—' : `${formatSigned(result.errors.clockDifferenceUs, 4)} µs`}</strong></div>
              <button className="experiment-button" onClick={useClockDemo}>SET CLOCK TO +24 µS ↗</button>
              <button className="subtle-button" onClick={() => set({ clockOffsetUs: 0 })}>Synchronise clock</button>
            </article>
            <article className="experiment-card experiment-violet">
              <div className="experiment-index">EXPERIMENT 03 / CONSTELLATION</div><div className="experiment-symbol">✳</div>
              <h3>More isn't always better.</h3><p>Compare satellites spread across the sky with satellites crowded into one direction. Count helps, but geometry controls the leverage of each measurement. The clustered preset is an exaggerated stress test, not a typical real GPS view.</p>
              <div className="experiment-dop"><div><span>PDOP</span><strong>{result.solver.dop?.pdop.toFixed(2) ?? '—'}</strong></div><div><span>GDOP</span><strong>{result.solver.dop?.gdop.toFixed(2) ?? '—'}</strong></div><div><span>VISIBLE</span><strong>{result.satellites.length}</strong></div></div>
              <div className="experiment-choice"><button className={config.geometry === 'well' ? 'selected' : ''} onClick={() => changeGeometry('well')}>WELL SPREAD</button><button className={config.geometry === 'clustered' ? 'selected' : ''} onClick={() => changeGeometry('clustered')}>CLUSTERED</button></div>
              <span className="experiment-footnote">DOP measures geometry-related sensitivity, not actual position error. The clustered preset is intentionally extreme.</span>
            </article>
          </div>
        </section>

        <section id="algorithm" className="section-block algorithm-section">
          <div className="section-heading"><div><div className="eyebrow">UNDER THE HOOD / 03</div><h2>Inside the algorithm<span>.</span></h2><p>The coordinates above come from an actual numerical solve. Inspect the estimated state, each iteration and the sensitivity matrix.</p></div></div>
          <div className="algorithm-grid">
            <article className="panel equation-panel">
              <div className="panel-heading"><div><span className="panel-kicker">THE MEASUREMENT MODEL</span><h3>Four unknowns</h3></div><span className="panel-icon">∑</span></div>
              <div className="equation-display">ρᵢ = ‖Sᵢ − R‖ + b + εᵢ</div>
              <p>Each satellite provides one pseudorange. The receiver solves for three coordinates and one shared clock-range bias.</p>
              <div className="unknown-list"><div><b>x</b><span>Receiver East coordinate</span></div><div><b>y</b><span>Receiver North coordinate</span></div><div><b>z</b><span>Receiver Up coordinate</span></div><div><b>b</b><span>Receiver clock offset, in km of range</span></div></div>
              <div className="minimum-rule"><strong>4</strong><span>independent measurements are the minimum for four unknowns in this basic 3D model. Good geometry is still essential.</span></div>
            </article>
            <article className="panel iterations-panel">
              <div className="panel-heading"><div><span className="panel-kicker">ACTUAL SOLVER TRACE</span><h3>Gauss–Newton iterations</h3></div><span className="live-tag">{result.solver.iterationCount} STEPS</span></div>
              {result.solver.iterations.length > 0 ? <div className="table-scroll"><table className="data-table iteration-table"><thead><tr><th>#</th><th>East (km)</th><th>North (km)</th><th>Up (km)</th><th>Clock (km)</th><th>ΔE</th><th>ΔN</th><th>ΔU</th><th>Δb</th><th>RMS (m)</th></tr></thead><tbody>{result.solver.iterations.map((iteration) => <tr key={iteration.iteration}><td>{String(iteration.iteration).padStart(2, '0')}</td><td>{iteration.state.x.toFixed(5)}</td><td>{iteration.state.y.toFixed(5)}</td><td>{iteration.state.z.toFixed(5)}</td><td>{iteration.state.b.toFixed(5)}</td><td>{iteration.delta.x.toExponential(2)}</td><td>{iteration.delta.y.toExponential(2)}</td><td>{iteration.delta.z.toExponential(2)}</td><td>{iteration.delta.b.toExponential(2)}</td><td>{(iteration.residualRmsKm * 1_000).toFixed(4)}</td></tr>)}</tbody></table></div> : <div className="empty-chart">No valid iteration trace. Check the measurement count and satellite geometry.</div>}
              <p className="table-note">Each row is the updated estimate after an actual solver step. ΔE, ΔN, ΔU and Δb are the applied parameter changes. The start estimate is [12, −8, 5, 0] km.</p>
            </article>
            <article className="panel jacobian-panel">
              <div className="panel-heading"><div><span className="panel-kicker">LOCAL SENSITIVITY</span><h3>Jacobian matrix</h3></div><span className="live-tag">N × 4</span></div>
              {jacobian.length > 0 ? <div className="table-scroll"><table className="matrix-table"><thead><tr><th>SV</th><th>∂ρ/∂x</th><th>∂ρ/∂y</th><th>∂ρ/∂z</th><th>∂ρ/∂b</th></tr></thead><tbody>{jacobian.map((row, index) => <tr key={result.satellites[index].id}><td>{result.satellites[index].id}</td>{row.map((value, column) => <td key={column}>{value.toFixed(5)}</td>)}</tr>)}</tbody></table></div> : <div className="empty-chart">The Jacobian requires a valid estimate and at least four visible satellites.</div>}
              <p className="table-note">Each row describes how one predicted pseudorange changes for a small change in each unknown.</p>
            </article>
            <article className="panel dop-panel">
              <div className="panel-heading"><div><span className="panel-kicker">GEOMETRY QUALITY</span><h3>Dilution of precision</h3></div><span className="panel-icon">⌖</span></div>
              {result.solver.dop ? <div className="dop-grid"><div><span>PDOP</span><strong>{result.solver.dop.pdop.toFixed(3)}</strong><small>Position geometry</small></div><div><span>TDOP</span><strong>{result.solver.dop.tdop.toFixed(3)}</strong><small>Clock geometry</small></div><div><span>GDOP</span><strong>{result.solver.dop.gdop.toFixed(3)}</strong><small>Combined geometry</small></div></div> : <div className="empty-chart">DOP is unavailable because the current geometry cannot support a reliable factorisation.</div>}
              <p className="table-note">DOP describes how geometry can amplify measurement uncertainty. It is not a direct reading of this run's position error.</p>
            </article>
          </div>
          <div className="math-note"><strong>Why least squares?</strong><span>With more than four satellites, the measurements may not intersect at one exact point because of noise and delays. Least squares finds an update that minimises the overall squared residuals. This build solves the linearised update with column-pivoted Householder QR rather than forming the less stable normal equations.</span></div>
        </section>

        <section className="limitations-section">
          <div><div className="eyebrow">MODEL BOUNDARIES / TRANSPARENCY</div><h2>An educational model, not a complete GPS receiver.</h2><p>This project demonstrates code-based positioning in a synthetic local East-North-Up frame. It does not decode live navigation messages or use real satellite ephemerides.</p></div>
          <div className="limitations-list"><span>Model assumption and omitted effects:</span><p>Satellite clock corrections are treated as already applied; this model estimates only the receiver clock bias. It does not calculate broadcast satellite-clock corrections, decode navigation data, apply ionospheric or tropospheric corrections, model relativity or Earth rotation during signal flight, simulate receiver tracking or multipath, or manage an operational constellation.</p></div>
        </section>
      </main>

      <footer className="footer"><a className="brand" href="#top"><span className="brand-mark">◎</span><span>ASTRA <i>LAB</i></span></a><span>WHERE AM I? / THE MATHEMATICS BEHIND GPS</span><span>BUILT FOR UNVEILING TECHNOLOGY · 2026</span></footer>
    </div>
  );
}
