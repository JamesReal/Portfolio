interface ModulePreviewSvgProps {
  id: string;
  alt: string;
}

/**
 * Domain-authentic control-room schematic SVG thumbnails for each live portfolio card.
 * Zero external image dependencies, crisp at any DPR, and accessible via role="img" + aria-label.
 */
export function ModulePreviewSvg({ id, alt }: ModulePreviewSvgProps) {
  return (
    <div className="aspect-[16/9] w-full bg-[#0e171f] border-b border-[#4a6172]/40 overflow-hidden flex items-center justify-center">
      <svg
        viewBox="0 0 320 180"
        className="w-full h-full"
        role="img"
        aria-label={alt}
      >
        <defs>
          <pattern id={`grid-${id}`} width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#4a6172" strokeOpacity="0.18" strokeWidth="0.7" />
          </pattern>
        </defs>
        <rect width="320" height="180" fill="#0e171f" />
        <rect width="320" height="180" fill={`url(#grid-${id})`} />

        {id === 'case-file' && (
          <g>
            {/* Tank silhouette half-filled */}
            <rect x="34" y="34" width="52" height="112" rx="14" fill="#17232e" stroke="#4a6172" strokeWidth="1.5" />
            <rect x="38" y="92" width="44" height="50" rx="9" fill="#7fd6c2" fillOpacity="0.25" />
            <line x1="28" y1="54" x2="34" y2="54" stroke="#f08080" strokeWidth="2.5" />
            <line x1="28" y1="118" x2="34" y2="118" stroke="#7fd6c2" strokeWidth="2.5" />
            {/* Trend chart */}
            <line x1="114" y1="128" x2="292" y2="128" stroke="#7fd6c2" strokeDasharray="4 4" strokeWidth="1.2" />
            <path d="M114 58 L152 62 L190 60 L226 66 L260 64 L290 66" fill="none" stroke="#f08080" strokeWidth="2.4" />
            <path d="M210 66 L240 88 L266 112 L290 124" fill="none" stroke="#ffc65c" strokeWidth="2" strokeDasharray="3 3" />
            <text x="114" y="148" fill="#9eb1bf" fontSize="9" fontFamily="JetBrains Mono, monospace">SP 34°F · FV-03 HALF FILL</text>
          </g>
        )}

        {id === 'go-live' && (
          <g>
            {[0, 1, 2, 3].map((row) => (
              <g key={row}>
                <rect x="28" y={36 + row * 28} width="108" height="20" rx="3" fill="#17232e" stroke="#4a6172" strokeWidth="1" />
                <rect x="36" y={43 + row * 28} width={row === 2 ? 32 : 56} height="6" rx="1" fill={row === 2 ? '#f08080' : '#9eb1bf'} fillOpacity="0.7" />
                <line x1="138" y1={46 + row * 28} x2="178" y2={46 + row * 28} stroke="#4a6172" strokeWidth="1.2" strokeDasharray={row === 2 ? '3 3' : undefined} />
                <rect x="180" y={36 + row * 28} width="112" height="20" rx="3" fill="#17232e" stroke={row === 2 ? '#ffc65c' : '#7fd6c2'} strokeOpacity="0.7" strokeWidth="1" />
                <rect x="188" y={43 + row * 28} width="72" height="6" rx="1" fill={row === 2 ? '#ffc65c' : '#7fd6c2'} fillOpacity="0.7" />
              </g>
            ))}
          </g>
        )}

        {id === 'integration' && (
          <g>
            <rect x="28" y="48" width="76" height="84" rx="6" fill="#17232e" stroke="#4a6172" strokeWidth="1.5" />
            <text x="66" y="88" textAnchor="middle" fill="#e8eef2" fontSize="10" fontFamily="Space Grotesk, sans-serif">ORDER</text>
            <text x="66" y="102" textAnchor="middle" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">REST JSON</text>
            <rect x="216" y="48" width="76" height="84" rx="6" fill="#17232e" stroke="#7fd6c2" strokeWidth="1.5" />
            <text x="254" y="88" textAnchor="middle" fill="#e8eef2" fontSize="10" fontFamily="Space Grotesk, sans-serif">WMS</text>
            <text x="254" y="102" textAnchor="middle" fill="#7fd6c2" fontSize="8" fontFamily="JetBrains Mono, monospace">200 OK</text>
            <line x1="104" y1="74" x2="216" y2="74" stroke="#f08080" strokeWidth="1.8" strokeDasharray="4 3" />
            <line x1="104" y1="106" x2="216" y2="106" stroke="#7fd6c2" strokeWidth="2.2" />
            <text x="160" y="66" textAnchor="middle" fill="#f08080" fontSize="8" fontFamily="JetBrains Mono, monospace">401 / 422 / 429</text>
            <text x="160" y="122" textAnchor="middle" fill="#7fd6c2" fontSize="8" fontFamily="JetBrains Mono, monospace">IDEMPOTENT RETRY</text>
          </g>
        )}

        {id === 'ops-kpi' && (
          <g>
            {[
              { x: 40, h: 96, c: '#ffc65c' },
              { x: 86, h: 68, c: '#ffc65c' },
              { x: 132, h: 48, c: '#7fd6c2' },
              { x: 178, h: 32, c: '#7fd6c2' },
              { x: 224, h: 20, c: '#4a6172' },
            ].map((b) => (
              <rect key={b.x} x={b.x} y={138 - b.h} width="32" height={b.h} rx="2" fill={b.c} fillOpacity="0.88" />
            ))}
            <path d="M56 76 L102 52 L148 39 L194 31 L240 27" fill="none" stroke="#e8eef2" strokeWidth="1.8" />
            <line x1="30" y1="138" x2="288" y2="138" stroke="#4a6172" strokeWidth="1.2" />
            <text x="40" y="156" fill="#9eb1bf" fontSize="8.5" fontFamily="JetBrains Mono, monospace">PARETO + SQL MATCH</text>
          </g>
        )}

        {id === 'planner' && (
          <g>
            {[0, 1, 2, 3].map((row) => (
              <g key={row}>
                <text x="26" y={51 + row * 28} fill="#9eb1bf" fontSize="8.5" fontFamily="JetBrains Mono, monospace">FV-0{row + 1}</text>
                <rect x="64" y={38 + row * 28} width="228" height="18" rx="3" fill="#17232e" stroke="#4a6172" strokeOpacity="0.5" />
                <rect x={68 + row * 12} y={41 + row * 28} width="64" height="12" rx="2" fill="#7fd6c2" fillOpacity="0.85" />
                <rect x={135 + row * 12} y={41 + row * 28} width="6" height="12" rx="1" fill="#4a6172" />
                <rect x={144 + row * 12} y={41 + row * 28} width="76" height="12" rx="2" fill="#ffc65c" fillOpacity="0.85" />
                <rect x={223 + row * 12} y={41 + row * 28} width="6" height="12" rx="1" fill="#4a6172" />
              </g>
            ))}
          </g>
        )}

        {id === 'journey-qa' && (
          <g>
            {[
              { x: 26, label: 'SEG', c: '#7fd6c2' },
              { x: 100, label: 'WAIT', c: '#ffc65c' },
              { x: 174, label: 'QA', c: '#7fd6c2' },
              { x: 248, label: 'A/B', c: '#e8eef2' },
            ].map((node, i) => (
              <g key={node.label}>
                <rect x={node.x} y="64" width="48" height="44" rx="6" fill="#17232e" stroke={node.c} strokeWidth="1.5" />
                <text x={node.x + 24} y="90" textAnchor="middle" fill={node.c} fontSize="10" fontFamily="JetBrains Mono, monospace">
                  {node.label}
                </text>
                {i < 3 && <line x1={node.x + 48} y1="86" x2={node.x + 74} y2="86" stroke="#4a6172" strokeWidth="1.8" />}
              </g>
            ))}
            <text x="160" y="138" textAnchor="middle" fill="#9eb1bf" fontSize="8.5" fontFamily="JetBrains Mono, monospace">BLOCKING GATE · SIMULATED SEND</text>
          </g>
        )}

        {id === 'cellar-controls' && (
          <g>
            {[0, 1, 2].map((i) => (
              <g key={i}>
                <rect x={36 + i * 92} y="32" width="64" height="106" rx="16" fill="#17232e" stroke={i === 1 ? '#ffc65c' : '#4a6172'} strokeWidth="1.6" />
                <rect x={42 + i * 92} y={i === 2 ? 120 : 62} width="52" height={i === 2 ? 12 : 70} rx="8" fill={i === 2 ? '#ffc65c' : '#7fd6c2'} fillOpacity={i === 2 ? 0.25 : 0.22} />
                <text x={68 + i * 92} y="156" textAnchor="middle" fill="#e8eef2" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                  FV-0{i + 1}
                </text>
              </g>
            ))}
          </g>
        )}

        {id === 'streamlit-1' && (
          <g>
            {[
              { x: 34, w: 54, label: 'RINSE', c: '#7fd6c2' },
              { x: 92, w: 94, label: 'CAUSTIC', c: '#ffc65c' },
              { x: 190, w: 52, label: 'ACID', c: '#8faec4' },
              { x: 246, w: 40, label: 'SANI', c: '#7fd6c2' },
            ].map((p) => (
              <g key={p.label}>
                <rect x={p.x} y="74" width={p.w} height="30" rx="4" fill={p.c} fillOpacity="0.82" />
                <text x={p.x + p.w / 2} y="93" textAnchor="middle" fill="#0e171f" fontSize="8" fontFamily="JetBrains Mono, monospace" fontWeight="600">
                  {p.label}
                </text>
              </g>
            ))}
            <text x="160" y="132" textAnchor="middle" fill="#9eb1bf" fontSize="8.5" fontFamily="JetBrains Mono, monospace">CIP CYCLE &amp; DOSING WINDOW</text>
          </g>
        )}

        {id === 'streamlit-2' && (
          <g>
            <line x1="36" y1="54" x2="286" y2="54" stroke="#f08080" strokeDasharray="5 4" strokeWidth="1.5" />
            {[
              { x: 46, h: 64, c: '#7fd6c2' },
              { x: 92, h: 86, c: '#ffc65c' },
              { x: 138, h: 78, c: '#7fd6c2' },
              { x: 184, h: 90, c: '#ffc65c' },
              { x: 230, h: 60, c: '#7fd6c2' },
            ].map((b) => (
              <rect key={b.x} x={b.x} y={142 - b.h} width="32" height={b.h} rx="2" fill={b.c} fillOpacity="0.85" />
            ))}
            <text x="286" y="48" textAnchor="end" fill="#f08080" fontSize="8" fontFamily="JetBrains Mono, monospace">CAPACITY CEILING</text>
          </g>
        )}

        {id === 'streamlit-3' && (
          <g>
            <path d="M32 126 L78 104 L126 112 L176 70 L226 84 L288 46" fill="none" stroke="#7fd6c2" strokeWidth="2.4" />
            <path d="M32 138 L78 130 L126 118 L176 110 L226 98 L288 94" fill="none" stroke="#ffc65c" strokeWidth="1.8" strokeDasharray="4 3" />
            <line x1="32" y1="146" x2="288" y2="146" stroke="#4a6172" strokeWidth="1.2" />
            <text x="32" y="160" fill="#9eb1bf" fontSize="8.5" fontFamily="JetBrains Mono, monospace">CYCLE TIME &amp; BOTTLENECKS</text>
          </g>
        )}

        {id === 'streamlit-4' && (
          <g>
            {[
              { y: 46, x: 34, w: 96, c: '#7fd6c2' },
              { y: 74, x: 96, w: 120, c: '#ffc65c' },
              { y: 102, x: 162, w: 108, c: '#8faec4' },
              { y: 130, x: 222, w: 64, c: '#7fd6c2' },
            ].map((bar) => (
              <g key={bar.y}>
                <rect x="34" y={bar.y} width="252" height="14" rx="2" fill="#17232e" />
                <rect x={bar.x} y={bar.y} width={bar.w} height="14" rx="2" fill={bar.c} fillOpacity="0.88" />
              </g>
            ))}
          </g>
        )}

        {id === 'streamlit-5' && (
          <g>
            {[
              { x: 46, w: 34, h: 46, label: '15 BBL' },
              { x: 106, w: 46, h: 74, label: '30 BBL' },
              { x: 178, w: 68, h: 104, label: '120 BBL' },
            ].map((t) => (
              <g key={t.label}>
                <rect x={t.x} y={138 - t.h} width={t.w} height={t.h} rx="12" fill="#17232e" stroke="#7fd6c2" strokeWidth="1.6" />
                <text x={t.x + t.w / 2} y="156" textAnchor="middle" fill="#9eb1bf" fontSize="8" fontFamily="JetBrains Mono, monospace">
                  {t.label}
                </text>
              </g>
            ))}
          </g>
        )}
      </svg>
    </div>
  );
}
