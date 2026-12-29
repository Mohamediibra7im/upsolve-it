import { ClipboardCheck, RefreshCw, Tags, Timer } from "lucide-react";
import { MODES } from "@/components/features/landing/modes";
import { publicPageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const metadata = publicPageMetadata("/modes");

// The rating windows are drawn on one scale: 400 below your rating to 300 above.
const at = (offset: number) => `${((offset + 400) / 700) * 100}%`;
const signed = (offset: number) =>
  offset < 0 ? `${-offset} below` : `${offset} above`;

/** The two ends of a scale, and your rating where it falls between them. */
const SCALE = "t-num relative flex justify-between text-xs leading-[18px]";

/** Ratings a set is drawn from, around your own. */
function Range({ window }: { window: [from: number, to: number] }) {
  return (
    <div className="grid gap-2 text-ink-muted">
      <div
        role="img"
        aria-label={`Problem ratings from ${signed(window[0])} to ${signed(window[1])} your rating`}
        className="relative h-7 rounded-sm bg-line"
      >
        <i
          className="absolute inset-y-0 rounded-sm bg-primary"
          style={{
            left: at(window[0]),
            right: `calc(100% - ${at(window[1])})`,
          }}
        />
        <i
          className="absolute -inset-y-1.5 w-0.5 bg-ink"
          style={{ left: at(0) }}
        />
      </div>
      <div aria-hidden="true" className={SCALE}>
        <span>−400</span>
        <span
          className="absolute -translate-x-1/2 whitespace-nowrap"
          style={{ left: at(0) }}
        >
          your rating
        </span>
        <span>+300</span>
      </div>
    </div>
  );
}

const STEPS = 22;
const YOU = 8;

/** The ladder: steps that rise, the ones behind you, and the one you are on. */
function Steps() {
  return (
    <div
      role="img"
      aria-label="110 levels, each a little harder than the one before"
      className="grid gap-2 text-ink-muted"
    >
      <div className="flex h-[54px] items-end gap-[3px]">
        {Array.from({ length: STEPS }, (_, i) => (
          <i
            key={i}
            className={cn(
              "flex-1 rounded-[1px]",
              i === YOU ? "bg-primary" : i < YOU ? "bg-primary/45" : "bg-line",
            )}
            style={{ height: `${12 + (88 * i) / (STEPS - 1)}%` }}
          />
        ))}
      </div>
      <div className={SCALE}>
        <span>900</span>
        <span>4050</span>
      </div>
    </div>
  );
}

/** An example of how Weakness orders topics: the weakest leads the set. */
function Topics() {
  return (
    <div
      role="img"
      aria-label="An example: your weakest topics come first"
      className="grid gap-[7px]"
    >
      {[
        ["dp", 88],
        ["graphs", 61],
        ["greedy", 24],
      ].map(([topic, weight], i) => (
        <span
          key={topic}
          className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-3"
        >
          <span className="t-num text-xs leading-[18px] text-ink-muted">
            {topic}
          </span>
          <span className="h-3.5 rounded-sm bg-line">
            <i
              className={cn(
                "block h-full rounded-sm",
                i === 0 ? "bg-primary" : "bg-primary/45",
              )}
              style={{ width: `${weight}%` }}
            />
          </span>
        </span>
      ))}
    </div>
  );
}

function Fact({ value, unit }: { value: string; unit: string }) {
  return (
    <span className="flex items-baseline gap-[7px] whitespace-nowrap">
      <b className="font-heading text-[34px] font-extrabold tabular-nums leading-none sm:text-[40px]">
        {value}
      </b>
      <span className="text-sm text-ink-muted">{unit}</span>
    </span>
  );
}

const INCLUDED = [
  {
    icon: Tags,
    title: "Topic filter",
    text: "Limit a set to the topics you choose.",
  },
  {
    icon: Timer,
    title: "A clock per problem",
    text: "See where the time went, problem by problem.",
  },
  {
    icon: RefreshCw,
    title: "Live verdicts",
    text: "Results arrive from your submissions on the judge.",
  },
  {
    icon: ClipboardCheck,
    title: "A review afterwards",
    text: "Time against expected, attempts, and what to revisit.",
  },
];

export default function Page() {
  return (
    <>
      <div className="wrap">
        <header className="grid items-end gap-x-12 gap-y-6 pb-11 pt-16 lg:grid-cols-2 lg:pt-[72px]">
          <div>
            <p className="t-eyebrow">Training modes</p>
            <h1 className="t-d1 mt-4">Five ways to train.</h1>
          </div>
          <p className="t-lg t-muted">
            Every session is a timed set of problems chosen around your rating.
            The mode decides how hard, how long and how much you are told.
          </p>
        </header>

        <div className="grid gap-3 pb-[72px] sm:gap-4 md:grid-cols-2 xl:grid-cols-6">
          {MODES.map((mode, i) => (
            <section
              key={mode.id}
              id={mode.id}
              className={cn(
                "u-panel grid grid-rows-[auto_auto_1fr] gap-[18px] p-5 sm:gap-[22px] sm:p-7",
                // two wide cards, then three: 3 + 3, 2 + 2 + 2
                i < 2 ? "xl:col-span-3" : "xl:col-span-2",
                // two across, the fifth has the row to itself
                i === 4 && "md:max-xl:col-span-2",
              )}
            >
              <div className="flex items-center gap-3.5">
                <span className="u-notch" aria-hidden="true">
                  <mode.icon />
                </span>
                <h2 className="t-h1">{mode.name}</h2>
              </div>
              <div className="grid content-start gap-3.5">
                <div className="flex flex-wrap gap-x-7 gap-y-2">
                  <Fact value={mode.set} unit="problems" />
                  <Fact value={mode.minutes} unit="min" />
                </div>
                <p className="t-muted">{mode.detail}</p>
              </div>
              <div className="self-end">
                {mode.window ? (
                  <Range window={mode.window} />
                ) : mode.id === "ladder" ? (
                  <Steps />
                ) : (
                  <Topics />
                )}
              </div>
            </section>
          ))}
        </div>

        <section className="border-t border-line-strong py-[72px]">
          <h2 className="t-h1 mb-8">Every session includes</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {INCLUDED.map((item) => (
              <div key={item.title} className="grid content-start gap-2">
                <item.icon className="size-[22px]" aria-hidden="true" />
                <b>{item.title}</b>
                <span className="t-muted">{item.text}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
