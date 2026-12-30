export type Tool = "bold" | "italic" | "link" | "list" | "code" | "quote";
/** Replace from..to with text, then select these letters. */
export type Change = {
  from: number;
  to: number;
  text: string;
  select: [number, number];
};

/** What a toolbar button does to the text. Pressed again, a mark comes off. */
export function change(
  tool: Tool,
  value: string,
  start: number,
  end: number,
): Change {
  const chosen = value.slice(start, end);
  const wrap = (before: string, after: string, empty: string): Change => {
    if (
      value.slice(0, start).endsWith(before) &&
      value.slice(end).startsWith(after)
    ) {
      const from = start - before.length;
      return {
        from,
        to: end + after.length,
        text: chosen,
        select: [from, from + chosen.length],
      };
    }
    const inside = chosen || empty;
    const at = start + before.length;
    return {
      from: start,
      to: end,
      text: before + inside + after,
      select: [at, at + inside.length],
    };
  };
  const lines = (mark: string): Change => {
    const from = value.lastIndexOf("\n", start - 1) + 1;
    const next = value.indexOf("\n", end);
    const to = next < 0 ? value.length : next;
    const all = value.slice(from, to).split("\n");
    const marked = all.every((line) => line.startsWith(mark));
    const text = all
      .map((line) => (marked ? line.slice(mark.length) : mark + line))
      .join("\n");
    // one line: keep typing at its end
    return {
      from,
      to,
      text,
      select: [all.length > 1 ? from : from + text.length, from + text.length],
    };
  };

  switch (tool) {
    case "bold":
      return wrap("**", "**", "bold");
    case "italic":
      return wrap("_", "_", "italic");
    case "code":
      return chosen.includes("\n")
        ? wrap("```\n", "\n```", "")
        : wrap("`", "`", "code");
    case "list":
      return lines("- ");
    case "quote":
      return lines("> ");
    case "link": {
      const words = chosen || "words";
      const at = start + words.length + 3;
      return {
        from: start,
        to: end,
        text: `[${words}](https://)`,
        select: [at, at + "https://".length],
      };
    }
  }
}
