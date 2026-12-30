"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import dynamic from "next/dynamic";
import {
  Bold,
  Code,
  Italic,
  Link as LinkIcon,
  List,
  Send,
  TextQuote,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { change, type Tool } from "./markdownTools";
import { Period } from "./parts";

// its own "loading", or the page around it would blink out and take the cursor
const Markdown = dynamic(() => import("@/components/shared/Markdown"), {
  loading: () => <p className="t-muted">Loading…</p>,
});

const MAX = 5000;
const TOOLS = [
  ["bold", "Bold", Bold],
  ["italic", "Italic", Italic],
  ["link", "Link", LinkIcon],
  ["list", "List", List],
  ["code", "Code", Code],
  ["quote", "Quote", TextQuote],
] as const;

/** Unsent words outlive the message being closed and the page being left. */
const drafts = {
  key: (id: string) => `feedback-draft:${id}`,
  read(id: string) {
    try {
      return sessionStorage.getItem(this.key(id));
    } catch {
      return null;
    }
  },
  write(id: string, text: string | null) {
    try {
      if (text === null) sessionStorage.removeItem(this.key(id));
      else sessionStorage.setItem(this.key(id), text);
    } catch {
      // private window: the words live as long as the editor
    }
  },
};

/** Markdown on one side, what the member will see on the other. Where there is
 *  no room for both, one at a time. */
export default function ReplyEditor({
  id,
  sent,
  busy,
  onSend,
}: {
  id: string;
  /** The reply they already have. */
  sent: string | null;
  busy: boolean;
  /** Says whether it was sent. */
  onSend: (reply: string) => Promise<boolean>;
}) {
  const [text, setText] = useState(() => drafts.read(id) ?? sent ?? "");
  const [view, setView] = useState<0 | 1>(0);
  const area = useRef<HTMLTextAreaElement>(null);

  const type = (next: string) => {
    setText(next);
    drafts.write(id, next === (sent ?? "") ? null : next);
  };
  const apply = (tool: Tool) => {
    const box = area.current;
    if (!box) return;
    const c = change(tool, box.value, box.selectionStart, box.selectionEnd);
    box.focus();
    box.setSelectionRange(c.from, c.to);
    // the only way in that Ctrl+Z can take back; where it is missing, plainly
    if (!document.execCommand?.("insertText", false, c.text)) {
      box.setRangeText(c.text, c.from, c.to);
      type(box.value);
    }
    box.setSelectionRange(...c.select);
  };

  // as the server counts it
  const length = text.replace(/\t/g, "    ").trim().length;
  const ready =
    !busy && length > 0 && length <= MAX && text.trim() !== sent?.trim();
  const send = async () => {
    if (ready && (await onSend(text))) drafts.write(id, null);
  };
  const keys = (e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
    const tool = { b: "bold", i: "italic" }[e.key.toLowerCase()];
    if (!tool && e.key !== "Enter") return;
    e.preventDefault();
    if (tool) apply(tool as Tool);
    else void send();
  };

  return (
    <form
      className="a-write"
      data-view={view}
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <div className="a-write__switch">
        <Period
          label="Write or preview"
          options={[
            [0, "Write"],
            [1, "Preview"],
          ]}
          value={view}
          onChange={setView}
        />
      </div>
      <div className="a-write__two">
        <div className="a-write__col">
          <div className="a-write__top">
            <label htmlFor="reply-text">Your reply</label>
            <div role="toolbar" aria-label="Markdown" className="a-tools">
              {TOOLS.map(([tool, label, Icon]) => (
                <button
                  key={tool}
                  type="button"
                  aria-label={label}
                  title={label}
                  onClick={() => apply(tool)}
                >
                  <Icon aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
          <textarea
            ref={area}
            id="reply-text"
            className="u-input a-write__area"
            rows={10}
            value={text}
            placeholder="Markdown works here"
            aria-invalid={length > MAX}
            aria-describedby="reply-count"
            onChange={(e) => type(e.target.value)}
            onKeyDown={keys}
          />
        </div>
        <div className="a-write__col">
          <div className="a-write__top">
            <span>What they will see</span>
          </div>
          <div className="a-write__view">
            {text.trim() ? (
              <Markdown newTab>{text}</Markdown>
            ) : (
              <p className="t-muted">Nothing to show yet.</p>
            )}
          </div>
        </div>
      </div>
      <div className="a-write__foot">
        <Button type="submit" disabled={!ready}>
          <Send aria-hidden="true" />
          {sent ? "Save changes" : "Send reply"}
        </Button>
        <span
          id="reply-count"
          className="a-write__count"
          data-over={length > MAX || undefined}
        >
          {length} / {MAX}
        </span>
      </div>
    </form>
  );
}
