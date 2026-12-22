/** A cover with something that floats: what lies under water is shifted, as it is in a pool. */
export function Book() {
  return (
    <svg className="art" viewBox="0 0 460 600" aria-hidden="true" translate="no">
      <path d="M48 44h378v532H60l-20-14z" fill="var(--mid-ink)" />
      <rect x="44" y="38" width="372" height="530" fill="#ffffff" />
      <rect x="34" y="28" width="376" height="532" fill="var(--mid-2)" />
      <rect x="34" y="392" width="376" height="168" fill="var(--mid-3)" />
      <path d="M142 392a88 88 0 0 1 176 0z" fill="var(--mid-1)" />
      <path d="M168 392a88 88 0 0 0 176 0z" fill="var(--mid-4)" />
      <rect x="34" y="28" width="16" height="532" fill="var(--mid-2-ink)" opacity="0.18" />
      <g fill="var(--mid-2-ink)" fontWeight="700" fontSize="66" letterSpacing="-3.4">
        <text x="68" y="100">
          A Short
        </text>
        <text x="68" y="158">
          History of
        </text>
        <text x="68" y="216">
          Floating
        </text>
      </g>
      <text x="68" y="532" fontSize="25" fontWeight="700" letterSpacing="-0.6" fill="var(--mid-3-ink)">
        Imogen Drift
      </text>
    </svg>
  );
}
