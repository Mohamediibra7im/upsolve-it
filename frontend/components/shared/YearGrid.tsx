import "./activity-heatmap.css";

export type YearCell = {
  /** Column, from 0; `day` is 0 for Sunday. */
  week: number;
  day: number;
  count: number;
  title: string;
  /** A month's name, over the week it starts in. */
  month?: string;
};

const WEEKDAYS = ["Mon", "Wed", "Fri"];

/** Fits 54 weeks, the most a year can touch, in two rows on a phone. */
const HALF = 27;

const place = (week: number, day: number) =>
  ({
    "--w": week,
    "--d": day,
    "--half": Math.floor(week / HALF),
    "--hw": week % HALF,
  }) as React.CSSProperties;

/** A year of practice, one square per day. The last cell is today. A phone
 *  shows the two halves of the year one under the other. */
export default function YearGrid({
  cells,
  label,
}: {
  cells: YearCell[];
  label: string;
}) {
  const weeks = (cells.at(-1)?.week ?? 0) + 1;
  return (
    <div
      className="act__grid"
      style={{ "--weeks": weeks } as React.CSSProperties}
      role="img"
      aria-label={label}
    >
      {cells.map(
        ({ month, week }) =>
          month && (
            <span
              key={`m${week}`}
              className="act__month"
              style={place(week, -1)}
            >
              {month}
            </span>
          ),
      )}
      {WEEKDAYS.map((name, i) => (
        <span key={name} className="act__wday" style={place(-1, i * 2 + 1)}>
          {name}
        </span>
      ))}
      {cells.map(({ week, day, count, title }, i) => (
        <i
          key={`${week}-${day}`}
          data-l={Math.min(count, 4)}
          data-today={i === cells.length - 1 || undefined}
          style={place(week, day)}
          title={title}
        />
      ))}
    </div>
  );
}
