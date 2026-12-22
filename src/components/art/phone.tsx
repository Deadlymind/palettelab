/** Swimmers in the other lanes: which lane, and how far from the end. */
const others = [
  [0, 58],
  [0, 164],
  [1, 104],
  [3, 40],
  [3, 176],
  [4, 122],
] as const;
const LANE = 60.8;

/** A small app on a phone that runs out of the picture at the bottom. */
export function Phone() {
  return (
    <svg className="art" viewBox="0 0 360 640" aria-hidden="true" translate="no">
      <rect width="360" height="760" rx="54" fill="#000000" />
      <rect x="11" y="11" width="338" height="738" rx="44" fill="var(--light)" />
      <circle cx="180" cy="37" r="9" fill="#000000" />
      <g fill="var(--light-ink)" fontWeight="700">
        <text x="40" y="44" fontSize="17">
          21:48
        </text>
        <text x="28" y="122" fontSize="60" letterSpacing="-3">
          Lane 3
        </text>
        <text x="28" y="174" fontSize="60" letterSpacing="-3">
          is yours
        </text>
      </g>
      <rect x="28" y="204" width="304" height="224" fill="var(--light-2)" />
      <rect x={28 + LANE * 2} y="204" width={LANE} height="224" fill="var(--light-1)" />
      <g stroke="var(--light)" strokeWidth="4" strokeDasharray="10 7">
        {[1, 2, 3, 4].map((lane) => (
          <path key={lane} d={`M${28 + LANE * lane} 204v224`} />
        ))}
      </g>
      <g fill="var(--light)">
        {others.map(([lane, y]) => (
          <g key={`${lane}-${y}`} transform={`translate(${28 + LANE * (lane + 0.5)} ${204 + y})`}>
            <circle r="9" />
            <path d="M-3 14h6v24h-6z" />
          </g>
        ))}
      </g>
      <g fill="var(--light-3)" transform={`translate(${28 + LANE * 2.5} 318)`}>
        <circle r="15" />
        <path d="M-5 22h10v38h-10z" />
      </g>
      <g fill="var(--light-ink)">
        <text x="28" y="488" fontSize="46" fontWeight="700" letterSpacing="-2">
          19°
        </text>
        <text x="96" y="470" fontSize="17">
          in the water,
        </text>
        <text x="96" y="490" fontSize="17">
          bracing on land
        </text>
        <text x="332" y="470" fontSize="17" textAnchor="end">
          7 of 20
        </text>
        <text x="332" y="490" fontSize="17" textAnchor="end">
          places left
        </text>
      </g>
      <rect x="28" y="516" width="304" height="62" fill="var(--light-ink)" />
      <text x="180" y="555" fontSize="23" fontWeight="700" textAnchor="middle" fill="var(--light)">
        Book 22:15
      </text>
      <text x="180" y="610" fontSize="16" textAnchor="middle" fill="var(--light-ink)">
        Cancel any time before you are wet
      </text>
    </svg>
  );
}
