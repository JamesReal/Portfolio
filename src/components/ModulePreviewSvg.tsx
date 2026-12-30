interface ModulePreviewSvgProps {
  id: string;
  alt: string;
}

/**
 * Compact, informative control-room schematic SVG graphics with explicit units/labels
 * matching the audit recommendations (JR-11, JR-12, JR-19).
 */
export function ModulePreviewSvg({ id, alt }: ModulePreviewSvgProps) {
  return (
    <div className="aspect-[16/8] w-full bg-[#0e171f] border-y border-[#4a6172]/35 overflow-hidden flex items-center justify-center">
      <svg viewBox="0 0 320 150" className="w-full h-full" role="img" aria-label={alt}>
        <rect width="320" height="150" fill="#0e171f" />

        {id === 'case-file' && (
          <g>
            {/* 50% filled tank posing the mystery without disclosing which valve actually moved (R3-02) */}
            <rect x="34" y="22" width="54" height="102" rx="14" fill="#17232e" stroke="#4a6172" strokeWidth="1.5" />
            <rect x="38" y="76" width="46" height="44" rx="9" fill="#7fd6c2" fillOpacity="0.22" />
            <line x1="16" y1="44" x2="34" y2="44" stroke="#ffc65c" strokeWidth="2.5" strokeDasharray="3 2" />
            <line x1="16" y1="98" x2="34" y2="98" stroke="#7fd6c2" strokeWidth="2.5" />
            <text x="102" y="42" fill="#ffc65c" fontSize="9" fontFamily="JetBrains Mono, monospace">FIELD CHECK: ?</text>
            <text x="102" y="56" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">stalled warm at 50%</text>
            <text x="102" y="96" fill="#7fd6c2" fontSize="9" fontFamily="JetBrains Mono, monospace">HMI + PLC: LOWER</text>
            <text x="102" y="110" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">commanded open</text>
            <text x="61" y="138" textAnchor="middle" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">FV-03 · 120 bbl</text>
          </g>
        )}

        {id === 'streamlit-1' && (
          <g>
            {/* Two cleanly spaced tank-to-brite assignments with zero overflow */}
            <rect x="16" y="28" width="142" height="40" rx="5" fill="#17232e" stroke="#7fd6c2" strokeWidth="1.2" />
            <text x="26" y="44" fill="#e8eef2" fontSize="8.5" fontFamily="JetBrains Mono, monospace">FV-01 → BT-01</text>
            <rect x="26" y="52" width="44" height="8" rx="2" fill="#7fd6c2" />
            <text x="76" y="59" fill="#7fd6c2" fontSize="7.5" fontFamily="JetBrains Mono, monospace">Short acid</text>

            <rect x="16" y="82" width="142" height="40" rx="5" fill="#17232e" stroke="#ffc65c" strokeWidth="1.2" />
            <text x="26" y="98" fill="#e8eef2" fontSize="8.5" fontFamily="JetBrains Mono, monospace">FV-02 → BT-02</text>
            <rect x="26" y="106" width="76" height="8" rx="2" fill="#ffc65c" />
            <text x="108" y="113" fill="#ffc65c" fontSize="7.5" fontFamily="JetBrains Mono, monospace">Full CIP</text>

            <rect x="172" y="28" width="132" height="94" rx="5" fill="#17232e" stroke="#4a6172" strokeOpacity="0.6" />
            <text x="182" y="48" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">DEMO COMPARISON</text>
            <text x="182" y="70" fill="#7fd6c2" fontSize="9.5" fontFamily="JetBrains Mono, monospace">18 h clean (-6 h)</text>
            <text x="182" y="88" fill="#ffc65c" fontSize="9.5" fontFamily="JetBrains Mono, monospace">40 h wait (-29 h)</text>
            <text x="182" y="108" fill="#9eb1bf" fontSize="7" fontFamily="JetBrains Mono, monospace">vs. first-come order</text>
          </g>
        )}

        {id === 'streamlit-2' && (
          <g>
            {/* Three-week priority schedule matching the linked Streamlit demo (R2-08) */}
            <text x="58" y="24" fill="#9eb1bf" fontSize="7.5" fontFamily="JetBrains Mono, monospace">WK 1</text>
            <text x="142" y="24" fill="#9eb1bf" fontSize="7.5" fontFamily="JetBrains Mono, monospace">WK 2</text>
            <text x="226" y="24" fill="#9eb1bf" fontSize="7.5" fontFamily="JetBrains Mono, monospace">WK 3</text>
            {[
              { y: 34, label: 'FV-01', bars: [{ x: 54, w: 92, c: '#7fd6c2' }, { x: 158, w: 118, c: '#ffc65c' }] },
              { y: 64, label: 'FV-02', bars: [{ x: 64, w: 116, c: '#8faec4' }, { x: 192, w: 90, c: '#7fd6c2' }] },
              { y: 94, label: 'FV-03', bars: [{ x: 54, w: 72, c: '#ffc65c' }, { x: 138, w: 108, c: '#e6a67e' }] },
            ].map((row) => (
              <g key={row.label}>
                <text x="16" y={row.y + 13} fill="#e8eef2" fontSize="8" fontFamily="JetBrains Mono, monospace">{row.label}</text>
                <rect x="52" y={row.y} width="250" height="20" rx="3" fill="#17232e" stroke="#4a6172" strokeOpacity="0.4" />
                {row.bars.map((b, idx) => (
                  <rect key={idx} x={b.x} y={row.y + 3} width={b.w} height="14" rx="2" fill={b.c} fillOpacity="0.88" />
                ))}
              </g>
            ))}
            <text x="16" y="138" fill="#9eb1bf" fontSize="7.8" fontFamily="JetBrains Mono, monospace">21-day demo: tank availability &amp; order priority</text>
          </g>
        )}

        {id === 'streamlit-3' && (
          <g>
            <path d="M26 108 L80 86 L132 94 L184 50 L238 64 L294 34" fill="none" stroke="#7fd6c2" strokeWidth="2.4" />
            <path d="M26 118 L80 110 L132 100 L184 96 L238 86 L294 82" fill="none" stroke="#ffc65c" strokeWidth="1.8" strokeDasharray="4 3" />
            <line x1="26" y1="124" x2="294" y2="124" stroke="#4a6172" strokeWidth="1" />
            <text x="26" y="138" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">Overall loss → line → shift → next investigation</text>
          </g>
        )}

        {id === 'streamlit-4' && (
          <g>
            {[
              { y: 28, x: 24, w: 80, c: '#7fd6c2', label: 'Define' },
              { y: 54, x: 80, w: 96, c: '#ffc65c', label: 'Measure' },
              { y: 80, x: 140, w: 100, c: '#8faec4', label: 'Analyze' },
              { y: 106, x: 204, w: 90, c: '#7fd6c2', label: 'Verify' },
            ].map((bar) => (
              <g key={bar.label}>
                <rect x="24" y={bar.y} width="272" height="16" rx="2" fill="#17232e" />
                <rect x={bar.x} y={bar.y} width={bar.w} height="16" rx="2" fill={bar.c} fillOpacity="0.88" />
                <text x={bar.x + 6} y={bar.y + 11} fill="#0e171f" fontSize="8" fontFamily="JetBrains Mono, monospace" fontWeight="600">{bar.label}</text>
              </g>
            ))}
            <text x="24" y="138" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">DMAIC · Agile · fictional Meridian workspace</text>
          </g>
        )}

        {id === 'streamlit-5' && (
          <g>
            {[
              { x: 24, label: 'Malt (lbs)', pW: 34, sW: 132 },
              { x: 24, label: 'Hops (lbs)', pW: 24, sW: 86 },
              { x: 24, label: 'Water (bbl)', pW: 30, sW: 148 },
            ].map((r, i) => (
              <g key={r.label}>
                <text x="24" y={40 + i * 32} fill="#e8eef2" fontSize="8.5" fontFamily="JetBrains Mono, monospace">{r.label}</text>
                <rect x="110" y={30 + i * 32} width={r.pW} height="8" rx="2" fill="#4a6172" />
                <rect x="110" y={40 + i * 32} width={r.sW} height="8" rx="2" fill="#7fd6c2" />
              </g>
            ))}
            <text x="24" y="136" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">Pilot (gray) vs. scaled production (teal) · brew sheet</text>
          </g>
        )}

        {id === 'go-live' && (
          <g>
            {[0, 1, 2].map((row) => (
              <g key={row}>
                <rect x="24" y={28 + row * 28} width="110" height="20" rx="3" fill="#17232e" stroke="#4a6172" />
                <rect x="32" y={35 + row * 28} width={row === 1 ? 36 : 62} height="6" rx="1" fill={row === 1 ? '#f08080' : '#9eb1bf'} fillOpacity="0.7" />
                <line x1="138" y1={38 + row * 28} x2="176" y2={38 + row * 28} stroke="#4a6172" strokeDasharray={row === 1 ? '3 2' : undefined} />
                <rect x="180" y={28 + row * 28} width="116" height="20" rx="3" fill="#17232e" stroke={row === 1 ? '#ffc65c' : '#7fd6c2'} strokeOpacity="0.8" />
                <text x="238" y={41 + row * 28} textAnchor="middle" fill={row === 1 ? '#ffc65c' : '#7fd6c2'} fontSize="7.5" fontFamily="JetBrains Mono, monospace">
                  {row === 0 ? 'DATA OK' : row === 1 ? 'REVIEW ROW' : 'SIGN-OFF GATE'}
                </text>
              </g>
            ))}
            <text x="24" y="134" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">8 input rows → reconciled CSV · launch gate separate</text>
          </g>
        )}

        {id === 'integration' && (
          <g>
            <rect x="24" y="34" width="76" height="68" rx="5" fill="#17232e" stroke="#4a6172" />
            <text x="62" y="66" textAnchor="middle" fill="#e8eef2" fontSize="9.5" fontFamily="Space Grotesk, sans-serif">ORDER</text>
            <text x="62" y="80" textAnchor="middle" fill="#9eb1bf" fontSize="7.5" fontFamily="JetBrains Mono, monospace">REST/JSON</text>
            <rect x="220" y="34" width="76" height="68" rx="5" fill="#17232e" stroke="#7fd6c2" />
            <text x="258" y="66" textAnchor="middle" fill="#e8eef2" fontSize="9.5" fontFamily="Space Grotesk, sans-serif">WMS</text>
            <text x="258" y="80" textAnchor="middle" fill="#7fd6c2" fontSize="7.5" fontFamily="JetBrains Mono, monospace">1 RECORD</text>
            <line x1="100" y1="54" x2="220" y2="54" stroke="#f08080" strokeDasharray="4 3" strokeWidth="1.6" />
            <line x1="100" y1="84" x2="220" y2="84" stroke="#7fd6c2" strokeWidth="2" />
            <text x="160" y="48" textAnchor="middle" fill="#f08080" fontSize="7.5" fontFamily="JetBrains Mono, monospace">504 / 401</text>
            <text x="160" y="98" textAnchor="middle" fill="#7fd6c2" fontSize="7.5" fontFamily="JetBrains Mono, monospace">RECONCILE → OK</text>
            <text x="24" y="132" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">Verified reply templates · idempotent retry</text>
          </g>
        )}

        {id === 'ops-kpi' && (
          <g>
            {[
              { x: 34, h: 78, c: '#ffc65c' },
              { x: 80, h: 56, c: '#ffc65c' },
              { x: 126, h: 40, c: '#7fd6c2' },
              { x: 172, h: 26, c: '#7fd6c2' },
              { x: 218, h: 16, c: '#4a6172' },
            ].map((b) => (
              <rect key={b.x} x={b.x} y={114 - b.h} width="32" height={b.h} rx="2" fill={b.c} fillOpacity="0.88" />
            ))}
            <path d="M50 62 L96 42 L142 32 L188 26 L234 22" fill="none" stroke="#e8eef2" strokeWidth="1.6" />
            <line x1="24" y1="114" x2="296" y2="114" stroke="#4a6172" />
            <text x="24" y="134" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">CTE pre-agg SQL · Pareto cum % · row totals</text>
          </g>
        )}

        {id === 'planner' && (
          <g>
            <text x="24" y="54" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">FV-01</text>
            <rect x="64" y="40" width="90" height="20" rx="3" fill="#7fd6c2" />
            <rect x="158" y="40" width="14" height="20" rx="2" fill="#4a6172" />
            <rect x="176" y="40" width="110" height="20" rx="3" fill="#ffc65c" />
            <text x="165" y="34" textAnchor="middle" fill="#9eb1bf" fontSize="7" fontFamily="JetBrains Mono, monospace">CIP 1d</text>

            <text x="24" y="92" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">FV-02</text>
            <rect x="64" y="78" width="110" height="20" rx="3" fill="#8faec4" />
            <rect x="178" y="78" width="14" height="20" rx="2" fill="#4a6172" />
            <rect x="196" y="78" width="90" height="20" rx="3" fill="#7fd6c2" />
            <text x="24" y="134" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">Tank capacity plan + material receipt risk dates</text>
          </g>
        )}

        {id === 'journey-qa' && (
          <g>
            {[
              { x: 24, label: 'SEG', c: '#7fd6c2' },
              { x: 96, label: 'WAIT', c: '#ffc65c' },
              { x: 168, label: 'QA', c: '#7fd6c2' },
              { x: 240, label: 'A/B', c: '#e8eef2' },
            ].map((node, i) => (
              <g key={node.label}>
                <rect x={node.x} y="46" width="52" height="44" rx="5" fill="#17232e" stroke={node.c} strokeWidth="1.4" />
                <text x={node.x + 26} y="72" textAnchor="middle" fill={node.c} fontSize="10" fontFamily="JetBrains Mono, monospace">
                  {node.label}
                </text>
                {i < 3 && <line x1={node.x + 52} y1="68" x2={node.x + 72} y2="68" stroke="#4a6172" strokeWidth="1.6" />}
              </g>
            ))}
            <text x="24" y="132" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">Blocking checks · suppressions excluded · mock send</text>
          </g>
        )}

        {id === 'cellar-controls' && (
          <g>
            {[0, 1, 2].map((i) => (
              <g key={i}>
                <rect x={38 + i * 90} y="24" width="60" height="86" rx="14" fill="#17232e" stroke={i === 2 ? '#ffc65c' : '#4a6172'} strokeWidth="1.5" />
                <rect x={44 + i * 90} y={i === 2 ? 96 : 50} width="48" height={i === 2 ? 10 : 54} rx="6" fill={i === 2 ? '#ffc65c' : '#7fd6c2'} fillOpacity="0.22" />
                <text x={68 + i * 90} y="124" textAnchor="middle" fill="#e8eef2" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
                  FV-0{i + 1}
                </text>
              </g>
            ))}
            <text x="160" y="140" textAnchor="middle" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">Interlocks · active vs history alarms · fail-safe</text>
          </g>
        )}
      </svg>
    </div>
  );
}
