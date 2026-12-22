import type { CSSProperties } from "react";

const hours = ["18:00", "19:00", "20:00", "21:00", "22:00", "23:00"];
/** The first group stands on the floor of the chart, the others on top of it. */
const groups = [
  { name: "Swimming lengths", counts: [16, 14, 10, 7, 4, 1] },
  { name: "Floating about", counts: [5, 8, 13, 16, 13, 7] },
  { name: "Here for the cocoa", counts: [1, 2, 4, 9, 17, 24] },
];
const totals = hours.map((_, hour) => groups.reduce((sum, { counts }) => sum + counts[hour], 0));
const most = Math.max(...totals);

/** People by the hour, stacked. The words are text in the ink of the ground, the colours only mark them. */
export function Chart() {
  return (
    <div className="chart" aria-hidden="true" translate="no">
      <div className="chart-words">
        <p className="chart-title">Who comes when</p>
        <p>An ordinary Friday at the lido, people by the hour</p>
        <ul>
          {[...groups].reverse().map(({ name }, index) => (
            <li key={name}>
              <span style={{ background: `var(--light-${groups.length - index})` }} />
              {name}
            </li>
          ))}
        </ul>
      </div>
      <ol className="bars">
        {hours.map((hour, at) => (
          <li key={hour}>
            <div className="bar" style={{ "--high": `${(totals[at] / most) * 100}%` } as CSSProperties}>
              <b className="num">{totals[at]}</b>
              {[...groups].reverse().map(({ name, counts }, index) => (
                <i key={name} style={{ flexGrow: counts[at], background: `var(--light-${groups.length - index})` }} />
              ))}
            </div>
            <span className="num">{hour}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
