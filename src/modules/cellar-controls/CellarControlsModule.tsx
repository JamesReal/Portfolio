import { useEffect, useState } from 'react';
import { Bell, ShieldAlert } from 'lucide-react';
import { ModuleShell, type ShellTab } from '../../components/ModuleShell.tsx';
import { StatusLabel } from '../../components/StatusLabel.tsx';
import { PORTFOLIO_MODULES } from '../../data/modules.ts';
import {
  applyTankFault,
  canTransitionState,
  setManualValvePct,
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
  const [shellTab, setShellTab] = useState<ShellTab>('overview');
  const [tanks, setTanks] = useState<CellarTank[]>(createInitialTanks);
  const [selectedTankId, setSelectedTankId] = useState<string>('FV-02');

  const handleReset = () => {
    setTanks(createInitialTanks());
    setSelectedTankId('FV-02');
  };

  // Gentle simulated process tick for Auto mode tanks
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
              : (nextLower * 0.008 + (t.fillPct > 65 ? nextUpper * 0.006 : 0));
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
      simulatedBadge="Simulated PLC / Cellar loop"
      howItWorks={{
        logic: [
          'Three fermenters run a 1.5-second simulated loop computing cooling demand from (Temp − Setpoint).',
          'Safety interlocks block unsafe state transitions (e.g., IL-01 blocks Fill during Clean; IL-02 blocks Empty directly from Ferment; IL-03 blocks Clean during Fill).',
          'Injecting a Failed Sensor fault immediately overrides both cooling valves to 0% (fail-safe) and blocks manual reopening until the fault clears.',
          'Every injected fault raises an acknowledgeable alarm.',
        ],
        assumptions: [
          'Structured-text code in the Logic View is a simplified illustration matching the active React state, not real deployable PLC code.',
        ],
        limits: [
          'Not connected to physical hardware, OPC UA, or industrial fieldbuses.',
          'Thermal response is scaled for quick interactive demonstration.',
        ],
      }}
    >
      {/* 3-Fermenter Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {tanks.map((t) => {
          const isSelected = t.id === active.id;
          const unacked = t.alarms.filter((a) => !a.acknowledged).length;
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
                  tone={unacked > 0 || t.fault !== 'none' ? 'error' : 'ok'}
                  label={t.fault === 'lost_comm' ? 'Comm Lost' : unacked > 0 ? `${unacked} Alarm` : t.mode}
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
                  <div className="text-[10px] text-[#9eb1bf] font-sans">Lower Vlv</div>
                  <div className="text-[#7fd6c2] font-semibold">{t.lowerValvePct}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#9eb1bf] font-sans">Upper Vlv</div>
                  <div className="text-[#ffc65c] font-semibold">{t.upperValvePct}%</div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Faceplate + Sequence + Fault Injection + Logic View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Faceplate */}
        <div className="lg:col-span-6 bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#e8eef2]">Faceplate: {active.id}</h2>
              <p className="text-xs text-[#9eb1bf]">Simulated control panel · {active.productName} ({active.fillPct}% fill)</p>
            </div>
            <div className="flex items-center gap-1 bg-[#0e171f] p-1 rounded-md border border-[#4a6172]/50">
              {(['Auto', 'Manual'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => updateActiveTank((t) => ({ ...t, mode: m, lastBlockReason: null }))}
                  className={`px-3 py-1 text-xs font-medium rounded cursor-pointer transition-colors ${
                    active.mode === m ? 'bg-[#7fd6c2] text-[#0e171f]' : 'text-[#9eb1bf] hover:text-[#e8eef2]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {active.lastBlockReason && (
            <div className="bg-[#0e171f] border border-[#f08080]/70 rounded-md p-3 flex items-start gap-2 text-xs text-[#f08080]">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{active.lastBlockReason}</span>
            </div>
          )}

          {/* Setpoint */}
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
              value={Math.min(68, Math.max(32, active.setpointF))}
              onChange={(e) => updateActiveTank((t) => ({ ...t, setpointF: Number(e.target.value) }))}
              className="w-full accent-[#7fd6c2]"
            />
          </label>

          {/* Manual valve controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#9eb1bf]">Lower jacket valve</span>
                <span className="font-mono tabular-nums text-[#e8eef2]">{active.lowerValvePct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                disabled={active.mode !== 'Manual'}
                value={active.lowerValvePct}
                onChange={(e) => updateActiveTank((t) => setManualValvePct(t, 'lower', Number(e.target.value)))}
                className="w-full accent-[#ffc65c] disabled:opacity-40"
              />
            </label>
            <label className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#9eb1bf]">Upper jacket valve</span>
                <span className="font-mono tabular-nums text-[#e8eef2]">{active.upperValvePct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                disabled={active.mode !== 'Manual'}
                value={active.upperValvePct}
                onChange={(e) => updateActiveTank((t) => setManualValvePct(t, 'upper', Number(e.target.value)))}
                className="w-full accent-[#ffc65c] disabled:opacity-40"
              />
            </label>
          </div>

          {/* State sequence */}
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

          {/* Fault injection */}
          <div className="space-y-2 pt-2 border-t border-[#4a6172]/30">
            <div className="text-xs font-medium text-[#9eb1bf]">Fault injection ({active.id})</div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'none', label: 'Clear fault' },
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

        {/* Logic View + Alarms */}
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

          <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#ffc65c]" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-[#e8eef2]">Alarms ({active.id})</h2>
            </div>
            {active.alarms.length === 0 ? (
              <p className="text-xs text-[#9eb1bf]">No alarms raised on {active.id}. Inject a fault to test alarm handling.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {active.alarms.map((alm) => (
                  <li
                    key={alm.id}
                    className="bg-[#0e171f] border border-[#4a6172]/40 rounded-md p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <StatusLabel
                        tone={alm.acknowledged ? 'neutral' : 'error'}
                        label={alm.acknowledged ? 'Acknowledged' : 'Active alarm'}
                      />
                      <p className="text-[#e8eef2]">{alm.text}</p>
                    </div>
                    {!alm.acknowledged && (
                      <button
                        type="button"
                        onClick={() => ackAlarm(alm.id)}
                        className="px-3 py-1 text-xs font-medium rounded border border-[#ffc65c] text-[#ffc65c] hover:bg-[#ffc65c] hover:text-[#0e171f] cursor-pointer whitespace-nowrap"
                      >
                        Acknowledge
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </ModuleShell>
  );
}
