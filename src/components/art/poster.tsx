import { useId } from "react";

/** A row of equal waves with a flat floor. */
function wave(y: number, height: number, length: number, shift: number, floor: number): string {
  let path = `M${-shift} ${y}`;
  for (let x = -shift; x < 600; x += length) path += `q${length / 4} ${-height} ${length / 2} 0t${length / 2} 0`;
  return `${path}V${floor}H${-shift}Z`;
}

/** What the moon leaves on the water: from the left, from the top, and how long. */
const glints = [
  [262, 536, 250],
  [330, 562, 142],
  [286, 588, 214],
  [352, 614, 92],
  [312, 640, 160],
  [368, 666, 58],
] as const;

/** The title changes sides where it crosses the moon, like the headline of the page on its columns. */
export function Poster() {
  const moon = useId();
  const title = (
    <g fontSize="214" fontWeight="700" letterSpacing="-13">
      <text x="30" y="236">
        Night
      </text>
      <text x="26" y="412">
        swim
      </text>
    </g>
  );
  return (
    <svg className="art" viewBox="0 0 600 800" aria-hidden="true">
      <clipPath id={moon}>
        <circle cx="408" cy="292" r="186" />
      </clipPath>
      <rect width="600" height="800" fill="var(--dark)" />
      <g fill="var(--dark-1)">{title}</g>
      <circle cx="408" cy="292" r="186" fill="var(--dark-1)" />
      <g fill="var(--dark-1-ink)" clipPath={`url(#${moon})`}>
        {title}
      </g>
      {/* The swimmer: the arm over the head, the body half under the next wave. */}
      <path d={wave(520, 15, 120, 30, 700)} fill="var(--dark-2)" />
      <g fill="none" stroke="var(--dark)" strokeLinecap="round" strokeLinejoin="round">
        <path d="M40 590 134 560" strokeWidth="26" />
        <path d="M136 556 170 502 226 540" strokeWidth="17" />
      </g>
      <circle cx="184" cy="556" r="21" fill="var(--dark)" />
      <path d={wave(578, 17, 150, 95, 700)} fill="var(--dark-3)" />
      <path d={wave(642, 19, 200, 20, 700)} fill="var(--dark-4)" />
      <g fill="var(--dark-1)">
        {glints.map(([x, y, width]) => (
          <rect key={y} x={x} y={y} width={width} height="9" rx="4.5" />
        ))}
      </g>
      <g fill="var(--dark-ink)">
        <text x="32" y="754" fontSize="31" fontWeight="700" letterSpacing="-1">
          Moonrise Lido
        </text>
        <text x="568" y="741" fontSize="21" textAnchor="end">
          Fridays from nine,
        </text>
        <text x="568" y="767" fontSize="21" textAnchor="end">
          until the lifeguard yawns
        </text>
      </g>
    </svg>
  );
}
