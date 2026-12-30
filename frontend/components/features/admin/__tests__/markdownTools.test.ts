import { change, type Tool } from "../markdownTools";

/** Presses a button with [chosen] selected; the result marks the selection. */
const press = (tool: Tool, marked: string) => {
  const start = marked.indexOf("[");
  const end = marked.indexOf("]") - 1;
  const value = marked.replace("[", "").replace("]", "");
  const c = change(tool, value, start, end);
  const next = value.slice(0, c.from) + c.text + value.slice(c.to);
  const [a, b] = c.select;
  return `${next.slice(0, a)}{${next.slice(a, b)}}${next.slice(b)}`;
};

it.each<[Tool, string, string]>([
  ["bold", "a [b] c", "a **{b}** c"],
  ["bold", "a **[b]** c", "a {b} c"],
  ["bold", "a []", "a **{bold}**"],
  ["code", "[x]", "`{x}`"],
  ["code", "[x\ny]", "```\n{x\ny}\n```"],
  ["link", "see [this]", "see (this)({https://})"],
  ["list", "one\n[two\nthree]", "one\n{- two\n- three}"],
  ["list", "[- two\n- three]", "{two\nthree}"],
  ["quote", "one\nt[]wo\nthree", "one\n> two{}\nthree"],
])("%s on %j", (tool, before, after) => {
  expect(press(tool, before).replace("[this]", "(this)")).toBe(after);
});
