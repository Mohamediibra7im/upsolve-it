import { render } from "@testing-library/react";
import Markdown from "../Markdown";

const html = (text: string) => render(<Markdown>{text}</Markdown>).container;

it("never lets HTML, a picture or a script link through", () => {
  const box = html(
    "<b>raw</b> <script>x</script> ![p](https://a.example/p.png)\n\n[bad](javascript:alert(1)) [data](data:text/html,x)",
  );
  expect(box.querySelector("b, script, img")).toBeNull();
  expect(box.textContent).toContain("<b>raw</b>");
  for (const a of box.querySelectorAll("a"))
    expect(a.getAttribute("href") ?? "").toBe("");
});

it("opens other sites in a new tab and our own pages here", () => {
  const [ours, theirs, sneaky] = html(
    "[a](/training) [b](https://a.example) [c](//a.example)",
  ).querySelectorAll("a");
  expect(ours.target).toBe("");
  expect(theirs.target).toBe("_blank");
  expect(theirs.rel).toContain("noopener");
  expect(sneaky.target).toBe("_blank");
});
