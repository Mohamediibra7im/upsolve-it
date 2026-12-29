import type { ReactNode } from "react";
import { CircleAlert, CircleDot, CircleX, type LucideIcon } from "lucide-react";
import { detailsOf, sentenceOf, toneOf } from "./events";
import { at } from "./parts";

export type LoggedEvent = {
  action: string;
  performedByHandle: string;
  details?: Record<string, unknown>;
  createdAt: string;
};

const ICONS: Record<string, LucideIcon> = {
  failed: CircleX,
  pending: CircleAlert,
};

/** One thing that happened, as a sentence. The mark's shape and colour both
 *  say how serious it is. */
export function EventRow({
  event,
  actor,
}: {
  event: LoggedEvent;
  /** Who did it; null when the page is about them. */
  actor: ReactNode;
}) {
  const tone = toneOf(event.action);
  const Icon = ICONS[tone ?? ""] ?? CircleDot;
  const sentence = sentenceOf(event.action, event.details);
  const more = detailsOf(event.details);
  return (
    <li className="a-row">
      <span className="a-tile" data-tone={tone}>
        <Icon aria-hidden="true" />
      </span>
      <span className="a-row__text">
        <b>
          {actor ? (
            <>
              {actor} <span className="font-normal">{sentence}</span>
            </>
          ) : (
            sentence[0].toUpperCase() + sentence.slice(1)
          )}
        </b>
        <span>
          {at(event.createdAt)}
          {more && `, ${more}`}
        </span>
      </span>
    </li>
  );
}
