import { useEffect, useState } from 'react';
import { Bell, ShieldAlert } from 'lucide-react';
import { ModuleShell, type ShellTab } from '../../components/ModuleShell.tsx';
import { StatusLabel } from '../../components/StatusLabel.tsx';
import { PORTFOLIO_MODULES } from '../../data/modules.ts';
import {
  applyTankFault,
  canTransitionState,
  setManualValvePct,
  setTankMode,
  setTankSetpoint,
  type CellarTank,
  type TankFault,
  type TankSequenceState,
} from '../../lib/core.ts';

const SEQUENCE_STATES: TankSequenceState[] = ['Idle', 'Fill', 'Ferment', 'Crash Cool', 'Empty', 'Clean'];

function createInitialTanks(): CellarTank[] {
  return [
    {
      id: 'FV-01',
      productName: 'Ridge Lager',
      state: 'Ferment',
      mode: 'Auto',
      fillPct: 92,
      tempF: 52.4,
      setpointF: 52.0,
      lowerValvePct: 45,
      upperValvePct: 25,
      cipValveOpen: false,
      fillValveOpen: false,
      drainValveOpen: false,
      fault: 'none',
      alarms: [],
      lastBlockReason: null,
    },
    {
      id: 'FV-02',
      productName: 'Canal IPA',
      state: 'Crash Cool',
      mode: 'Auto',
      fillPct: 88,
      tempF: 36.8,
      setpointF: 34.0,
      lowerValvePct: 80,
      upperValvePct: 60,
      cipValveOpen: false,
      fillValveOpen: false,
      drainValveOpen: false,
      fault: 'none',
      alarms: [],
      lastBlockReason: null,
    },
    {
      id: 'FV-03',
      productName: 'Orchard Wheat',
      state: 'Clean',
      mode: 'Auto',
      fillPct: 0,
      tempF: 145.0,
      setpointF: 150.0,
      lowerValvePct: 0,
      upperValvePct: 0,
      cipValveOpen: true,
      fillValveOpen: false,
      drainValveOpen: false,
      fault: 'none',
      alarms: [],
      lastBlockReason: null,
    },
  ];
}

interface CellarControlsModuleProps {
  onBackToPortfolio: () => void;
}

export function CellarControlsModule({ onBackToPortfolio }: CellarControlsModuleProps) {
  const meta = PORTFOLIO_MODULES.find((m) => m.id === 'cellar-controls')!;
  const [shellTab, setShellTab] = useState<ShellTab>('demo');
  const [tanks, setTanks] = useState<CellarTank[]>(createInitialTanks);
  const [selectedTankId, setSelectedTankId] = useState<string>('FV-02');

  const handleReset = () => {
    setTanks(createInitialTanks());
    setSelectedTankId('FV-02');
  };

  useEffect(() => {
    const id = window.setInterval(() => {
      setTanks((prev) =>
        prev.map((t) => {
          if (t.fault === 'lost_comm' || t.state === 'Clean' || t.state === 'Idle' || t.state === 'Empty') {
            return t;
          }
          let nextLower = t.lowerValvePct;
          let nextUpper = t.upperValvePct;

          if (t.fault === 'failed_sensor') {
            nextLower = 0;
            nextUpper = 0;
          } else if (t.mode === 'Auto') {
            const err = t.tempF - t.setpointF;
            const demand = Math.max(0, Math.min(100, Math.round(err * 18)));
            if (t.fault === 'reversed_signal') {
              nextLower = Math.round(demand * 0.3);
              nextUpper = demand;
            } else if (t.fault !== 'stuck_valve') {
              nextLower = demand;
              nextUpper = t.fillPct > 65 ? Math.round(demand * 0.6) : 0;
            }
          }

          const effectiveCooling =
            t.fault === 'failed_sensor'
              ? 0
              : nextLower * 0.008 + (t.fillPct > 65 ? nextUpper * 0.006 : 0);
          const drift = 0.08;
          const nextTemp = Math.round(Math.max(31, Math.min(72, t.tempF - effectiveCooling + drift)) * 10) / 10;

          return {
            ...t,
            tempF: nextTemp,
            lowerValvePct: nextLower,
            upperValvePct: nextUpper,
          };
        }),
      );
    }, 1500);
    return () => window.clearInterval(id);
  }, []);

  const active = tanks.find((t) => t.id === selectedTankId) ?? tanks[0];

  const updateActiveTank = (updater: (t: CellarTank) => CellarTank) => {
    setTanks((prev) => prev.map((t) => (t.id === active.id ? updater(t) : t)));
  };

  const handleStateClick = (nextState: TankSequenceState) => {
    const check = canTransitionState(active, nextState);
    if (!check.allowed) {
      updateActiveTank((t) => ({ ...t, lastBlockReason: check.reason }));
      return;
    }
    updateActiveTank((t) => ({
      ...t,
      state: nextState,
      cipValveOpen: nextState === 'Clean',
      fillValveOpen: nextState === 'Fill',
      drainValveOpen: nextState === 'Empty',
      fillPct: nextState === 'Clean' || nextState === 'Idle' || nextState === 'Empty' ? 0 : nextState === 'Fill' ? 50 : Math.max(50, t.fillPct),
      setpointF: nextState === 'Crash Cool' ? 34.0 : nextState === 'Ferment' ? 52.0 : nextState === 'Clean' ? 150.0 : t.setpointF,
      lastBlockReason: null,
    }));
  };

  const handleFault = (fault: TankFault) => {
    updateActiveTank((t) => applyTankFault(t, fault));
  };

  const ackAlarm = (alarmId: string) => {
    updateActiveTank((t) => ({
      ...t,
      alarms: t.alarms.map((a) => (a.id === alarmId ? { ...a, acknowledged: true } : a)),
    }));
  };

  // Requested vs observed physical valve state distinction
  const observedLower = active.fault === 'reversed_signal' ? active.upperValvePct : active.lowerValvePct;
  const observedUpper = active.fault === 'reversed_signal' ? active.lowerValvePct : active.upperValvePct;

  const activeConditions = active.alarms.filter((a) => a.conditionActive);
  const alarmHistory = active.alarms.filter((a) => !a.conditionActive);

  const activeStRule = `(* ILLUSTRATION ONLY — NOT REAL PLC CODE *)
PROGRAM Tank_${active.id.replace('-', '_')}
  // Active State: ${active.state} | Mode: ${active.mode}
  IF ${active.id.replace('-', '_')}_FAULT_SENSOR THEN
    // Fail-safe rule: close glycol valves immediately
    VLV_COOL_LOWER := 0;
    VLV_COOL_UPPER := 0;
    ALARM_ACTIVE   := TRUE;
  ELSIF STATE = 'Clean' AND CMD_FILL_OPEN THEN
    // Interlock IL-01: prevent product fill during CIP
    CMD_FILL_OPEN  := FALSE;
  ELSIF MODE = 'Auto' THEN
    DEMAND := LIMIT(0, (TEMP_F - ${active.setpointF.toFixed(1)}) * 18, 100);
    VLV_COOL_LOWER := ${active.fault === 'reversed_signal' ? 'DEMAND * 0.3 (* REVERSED FAULT *)' : 'DEMAND'};
    VLV_COOL_UPPER := ${active.fault === 'reversed_signal' ? 'DEMAND (* REVERSED FAULT *)' : 'IF FILL_PCT > 65 THEN DEMAND * 0.6 ELSE 0'};
  END_IF;
END_PROGRAM`;

  return (
    <ModuleShell
      meta={meta}
      activeTab={shellTab}
      onTabChange={setShellTab}
      onBackToPortfolio={onBackToPortfolio}
      onReset={handleReset}
      experienceNote="I’ve traced faults from operator screens to equipment on the floor. In this simulation, compare a valve command with the feedback and see what happens when a sensor fails."
      simulatedBadge="Simulated PLC / Cellar model"
      howItWorks={{
        logic: [
          'Acknowledging an alarm never clears the fault condition — clearing the fault moves it to Returned-to-Normal history.',
          'Selecting a different fault replaces the current active condition and records the prior condition as returned to normal.',
          'When communications are lost, live feedback is shown separately from the last known controller request.',
          'Injecting Failed Sensor closes both cooling valves immediately and blocks manual reopening until cleared.',
        ],
        assumptions: [
          'Structured-text code is an illustration matching this browser model, not deployable PLC code.',
        ],
        limits: [
          'Simulated thermal response belongs strictly to this browser model and does not represent live hardware.',
        ],
      }}
    >
      {/* 3-Fermenter Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {tanks.map((t) => {
          const isSelected = t.id === active.id;
          const activeCnt = t.alarms.filter((a) => a.conditionActive).length;
          const unackedReturned = t.alarms.filter((a) => !a.conditionActive && !a.acknowledged).length;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTankId(t.id)}
              className={`text-left bg-[#17232e] rounded-lg p-5 border transition-colors cursor-pointer space-y-3 ${
                isSelected ? 'border-[#ffc65c]' : 'border-[#4a6172]/60 hover:border-[#7fd6c2]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-display text-lg font-semibold text-[#e8eef2]">{t.id}</div>
                  <div className="text-xs text-[#9eb1bf]">{t.productName} · {t.state}</div>
                </div>
                <StatusLabel
                  tone={activeCnt > 0 || t.fault !== 'none' ? 'error' : unackedReturned > 0 ? 'warn' : 'ok'}
                  label={
                    t.fault === 'lost_comm'
                      ? 'Comm Lost'
                      : activeCnt > 0
                        ? 'Condition Active'
                        : unackedReturned > 0
                          ? 'Returned (unack)'
                          : t.mode
                  }
                />
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#4a6172]/30 text-xs font-mono tabular-nums">
                <div>
                  <div className="text-[10px] text-[#9eb1bf] font-sans">Temp</div>
                  <div className="text-[#e8eef2] font-semibold">
                    {t.fault === 'failed_sensor' ? 'ERR' : t.fault === 'lost_comm' ? '---' : `${t.tempF.toFixed(1)}°F`}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#9eb1bf] font-sans">Lower Req</div>
                  <div className="text-[#7fd6c2] font-semibold">{t.lowerValvePct}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#9eb1bf] font-sans">Upper Req</div>
                  <div className="text-[#ffc65c] font-semibold">{t.upperValvePct}%</div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Faceplate + Alarms + Logic */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#e8eef2]">Faceplate: {active.id}</h2>
              <p className="text-xs text-[#9eb1bf]">Simulated model · {active.productName} ({active.fillPct}% fill)</p>
            </div>
            <div className="flex items-center gap-1 bg-[#0e171f] p-1 rounded-md border border-[#4a6172]/50">
              {(['Auto', 'Manual'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={active.mode === m}
                  aria-disabled={active.fault === 'lost_comm'}
                  onClick={() => updateActiveTank((t) => setTankMode(t, m))}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                    active.fault === 'lost_comm'
                      ? active.mode === m
                        ? 'bg-[#7fd6c2]/60 text-[#0e171f] cursor-not-allowed'
                        : 'text-[#9eb1bf]/50 cursor-not-allowed'
                      : active.mode === m
                        ? 'bg-[#7fd6c2] text-[#0e171f] cursor-pointer'
                        : 'text-[#9eb1bf] hover:text-[#e8eef2] cursor-pointer'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {active.fault === 'lost_comm' && (
            <div className="bg-[#0e171f] border border-[#ffc65c]/60 rounded-md p-3 flex items-start gap-2 text-xs text-[#ffc65c]">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Communications lost — mode, setpoint, state, and valve commands are inhibited. Alarm acknowledgement and Clear condition remain available.
              </span>
            </div>
          )}

          {active.lastBlockReason && (
            <div className="bg-[#0e171f] border border-[#f08080]/70 rounded-md p-3 flex items-start gap-2 text-xs text-[#f08080]">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{active.lastBlockReason}</span>
            </div>
          )}

          {/* Requested vs Observed table */}
          <div className="bg-[#0e171f] border border-[#4a6172]/40 rounded-md p-3">
            <table className="w-full text-xs font-mono tabular-nums">
              <thead>
                <tr className="text-[#9eb1bf] font-sans border-b border-[#4a6172]/30">
                  <th className="pb-1.5 text-left font-medium">Cooling Zone</th>
                  <th className="pb-1.5 text-right font-medium">
                    {active.fault === 'lost_comm' ? 'Last Known Req.' : 'Controller Req.'}
                  </th>
                  <th className="pb-1.5 text-right font-medium">
                    {active.fault === 'lost_comm' ? 'Live Feedback' : 'Observed (Model)'}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="pt-1.5 text-[#e8eef2]">Lower Jacket</td>
                  <td className="pt-1.5 text-right text-[#7fd6c2]">{active.lowerValvePct}%</td>
                  <td className={`pt-1.5 text-right font-semibold ${observedLower !== active.lowerValvePct ? 'text-[#f08080]' : 'text-[#7fd6c2]'}`}>
                    {active.fault === 'lost_comm' ? 'NO LIVE DATA' : `${observedLower}%`}
                  </td>
                </tr>
                <tr>
                  <td className="pt-1 text-[#e8eef2]">Upper Jacket</td>
                  <td className="pt-1 text-right text-[#ffc65c]">{active.upperValvePct}%</td>
                  <td className={`pt-1 text-right font-semibold ${observedUpper !== active.upperValvePct ? 'text-[#f08080]' : 'text-[#ffc65c]'}`}>
                    {active.fault === 'lost_comm' ? 'NO LIVE DATA' : `${observedUpper}%`}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <label className="block space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[#9eb1bf]">Temperature setpoint</span>
              <span className="font-mono tabular-nums text-[#7fd6c2]">{active.setpointF.toFixed(1)}°F</span>
            </div>
            <input
              type="range"
              min={32}
              max={68}
              step={0.5}
              disabled={active.fault === 'lost_comm'}
              value={Math.min(68, Math.max(32, active.setpointF))}
              onChange={(e) => updateActiveTank((t) => setTankSetpoint(t, Number(e.target.value)))}
              className="w-full accent-[#7fd6c2] disabled:opacity-40"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#9eb1bf]">Lower valve (Manual)</span>
                <span className="font-mono tabular-nums text-[#e8eef2]">{active.lowerValvePct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                disabled={active.mode !== 'Manual' || active.fault === 'lost_comm'}
                value={active.lowerValvePct}
                onChange={(e) => updateActiveTank((t) => setManualValvePct(t, 'lower', Number(e.target.value)))}
                className="w-full accent-[#ffc65c] disabled:opacity-40"
              />
            </label>
            <label className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#9eb1bf]">Upper valve (Manual)</span>
                <span className="font-mono tabular-nums text-[#e8eef2]">{active.upperValvePct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                disabled={active.mode !== 'Manual' || active.fault === 'lost_comm'}
                value={active.upperValvePct}
                onChange={(e) => updateActiveTank((t) => setManualValvePct(t, 'upper', Number(e.target.value)))}
                className="w-full accent-[#ffc65c] disabled:opacity-40"
              />
            </label>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#4a6172]/30">
            <div className="text-xs font-medium text-[#9eb1bf]">State sequence (interlocks enforced)</div>
            <div className="flex flex-wrap gap-1.5">
              {SEQUENCE_STATES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleStateClick(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    active.state === st
                      ? 'bg-[#ffc65c] text-[#0e171f] border-[#ffc65c]'
                      : 'bg-[#0e171f] text-[#e8eef2] border-[#4a6172] hover:border-[#7fd6c2]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#4a6172]/30">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-xs font-medium text-[#9eb1bf]">Fault injection ({active.id})</div>
              <span className="text-[11px] text-[#9eb1bf]/80">Selecting another fault replaces the active one</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'none', label: 'Clear condition' },
                  { id: 'stuck_valve', label: 'Stuck valve' },
                  { id: 'failed_sensor', label: 'Failed sensor' },
                  { id: 'reversed_signal', label: 'Reversed signal' },
                  { id: 'lost_comm', label: 'Lost comm' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleFault(f.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    active.fault === f.id
                      ? f.id === 'none'
                        ? 'bg-[#7fd6c2] text-[#0e171f] border-[#7fd6c2]'
                        : 'bg-[#f08080] text-[#0e171f] border-[#f08080]'
                      : 'bg-[#0e171f] text-[#e8eef2] border-[#4a6172] hover:border-[#f08080]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Logic View + Separated Active Alarms vs History */}
        <div className="lg:col-span-6 space-y-5">
          <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#e8eef2]">Active Rule (Structured-Text Style)</h2>
              <span className="text-xs text-[#ffc65c]">Illustration only — not real PLC code</span>
            </div>
            <pre className="bg-[#0e171f] border border-[#4a6172]/50 rounded-md p-4 text-[11px] font-mono text-[#7fd6c2] overflow-x-auto leading-relaxed">
              {activeStRule}
            </pre>
          </div>

          <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#ffc65c]" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-[#e8eef2]">Active Conditions vs. Alarm History</h2>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-medium text-[#9eb1bf]">Active condition ({activeConditions.length})</div>
              {activeConditions.length === 0 ? (
                <p className="text-xs text-[#9eb1bf]">No active fault condition on {active.id}.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {activeConditions.map((alm) => (
                    <li key={alm.id} className="bg-[#0e171f] border border-[#f08080]/50 rounded-md p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusLabel
                          tone={alm.acknowledged ? 'warn' : 'error'}
                          label={alm.acknowledged ? 'Active · Acknowledged (fault persists)' : 'Active · Unacknowledged'}
                        />
                        {!alm.acknowledged && (
                          <button
                            type="button"
                            onClick={() => ackAlarm(alm.id)}
                            className="px-2.5 py-1 text-xs font-medium rounded border border-[#ffc65c] text-[#ffc65c] hover:bg-[#ffc65c] hover:text-[#0e171f] cursor-pointer"
                          >
                            Acknowledge
                          </button>
                        )}
                      </div>
                      <p className="text-[#e8eef2]">{alm.text}</p>
                      <p className="text-[#7fd6c2]"><span className="text-[#9eb1bf]">Next operator check:</span> {alm.nextCheck}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {alarmHistory.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-[#4a6172]/30">
                <div className="text-[11px] font-medium text-[#9eb1bf]">Returned-to-normal / history ({alarmHistory.length})</div>
                <ul className="space-y-2 text-xs">
                  {alarmHistory.map((alm) => (
                    <li key={alm.id} className="bg-[#0e171f] border border-[#4a6172]/40 rounded-md p-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <StatusLabel
                          tone={alm.acknowledged ? 'neutral' : 'warn'}
                          label={alm.acknowledged ? 'Returned · Acked (history)' : 'Returned to normal · Unacked'}
                        />
                        <p className="text-[#9eb1bf]">{alm.text}</p>
                      </div>
                      {!alm.acknowledged && (
                        <button
                          type="button"
                          onClick={() => ackAlarm(alm.id)}
                          className="px-2.5 py-1 text-xs font-medium rounded border border-[#4a6172] text-[#e8eef2] hover:border-[#7fd6c2] cursor-pointer"
                        >
                          Acknowledge
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </ModuleShell>
  );
}
