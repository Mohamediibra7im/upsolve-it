import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Workspace from "../Workspace";

const STATEMENT = {
  title: "Watermelon",
  timeLimit: "1 second",
  memoryLimit: "64 megabytes",
  sections: [{ kind: "story", html: "<p>Split it.</p>" }],
  samples: [{ input: "8\n", output: "YES\n" }],
  sourceUrl: "https://codeforces.com/problemset/problem/4/A",
};
const read = jest.fn();
const apiFetcher = jest.fn();
jest.mock("swr", () => ({
  __esModule: true,
  default: (key: string) => {
    read(key);
    return { data: STATEMENT, isLoading: false, mutate: jest.fn() };
  },
}));
jest.mock("@/lib/apiClient", () => ({
  swrFetcher: jest.fn(),
  apiFetcher: (...args: unknown[]) => apiFetcher(...args),
}));
// the editor needs a real browser; what it holds is the draft either way
jest.mock("../CodeEditor", () => ({
  __esModule: true,
  default: () => <textarea className="cm-content" aria-label="code" />,
}));

const problem = {
  contestId: 4,
  index: "A",
  name: "Watermelon",
  rating: 800,
  tags: [],
  url: "https://codeforces.com/problemset/problem/4/A",
  problemsetName: "",
  type: "PROGRAMMING",
  points: 0,
  solvedTime: null,
};
const show = (tryKeys?: string[], member?: boolean) =>
  render(
    <Workspace
      title="Set"
      problems={[problem]}
      statuses={[]}
      hideDetails={false}
      onProblemOpen={() => {}}
      tryKeys={tryKeys}
      member={member}
    />,
  );
const runAndReadRequest = async () => {
  apiFetcher.mockResolvedValue({
    results: [
      {
        status: "ok",
        output: "YES\n",
        error: "",
        exitCode: 0,
        timeMs: 15,
        memoryKb: 6336,
        truncated: false,
      },
    ],
  });
  fireEvent.click(screen.getByRole("button", { name: "Run" }));
  await waitFor(() => expect(apiFetcher).toHaveBeenCalledTimes(1));
  const [url, init] = apiFetcher.mock.calls[0] as [string, RequestInit];
  return { url, body: JSON.parse(String(init.body)) };
};

describe("Workspace", () => {
  beforeEach(() => jest.clearAllMocks());

  it("in a session, runs the cases it shows and submits on the judge", async () => {
    show();

    expect(read).toHaveBeenCalledWith(
      "/api/problems/statement?judge=codeforces&contestId=4&index=A",
    );
    expect(screen.getByRole("button", { name: "Submit" })).toBeTruthy();
    expect(screen.getByLabelText("Add a case of your own")).toBeTruthy();
    const { url, body } = await runAndReadRequest();
    expect(url).toBe("/api/run");
    expect(body.inputs).toEqual(["8\n"]);
    expect(await screen.findByText("All cases passed")).toBeTruthy();
  });

  it("keeps the switcher beside a page's own lead only when there is a choice", () => {
    const page = (problems: (typeof problem)[]) => (
      <Workspace
        title="Daily"
        lead={<h1>Today</h1>}
        problems={problems}
        statuses={[]}
        hideDetails={false}
        onProblemOpen={() => {}}
      />
    );
    const { rerender } = render(page([problem, { ...problem, index: "B" }]));
    expect(screen.getByRole("heading", { name: "Today" })).toBeTruthy();
    expect(screen.getByTitle("Problem B")).toBeTruthy();
    rerender(page([problem]));
    expect(screen.queryByTitle("Problem A")).toBeNull();
  });

  it("warns in the submit steps that an AtCoder result comes hours later", async () => {
    const steps = async (judge: "codeforces" | "atcoder") => {
      const page = render(
        <Workspace
          title="Set"
          problems={[{ ...problem, judge }]}
          statuses={[]}
          hideDetails={false}
          onProblemOpen={() => {}}
        />,
      );
      fireEvent.click(screen.getByRole("button", { name: "Submit" }));
      const text = (await screen.findByRole("dialog")).textContent;
      page.unmount();
      return text;
    };
    expect(await steps("atcoder")).toMatch(/can take several hours/);
    expect(await steps("codeforces")).not.toMatch(/several hours/);
  });

  it("for a visitor, names the fixed problem and sends no inputs", async () => {
    show(["watermelon"]);

    expect(read).toHaveBeenCalledWith(
      "/api/run/try/statement?problem=watermelon",
    );
    expect(
      screen
        .getByRole("link", { name: "Create an account" })
        .getAttribute("href"),
    ).toBe("/signup");
    expect(screen.queryByRole("button", { name: "Submit" })).toBeNull();
    expect(screen.queryByLabelText("Add a case of your own")).toBeNull();
    const { url, body } = await runAndReadRequest();
    expect(url).toBe("/api/run/try");
    expect(Object.keys(body).sort()).toEqual(["code", "language", "problem"]);
    expect(body.problem).toBe("watermelon");
    expect(await screen.findByText("All cases passed")).toBeTruthy();
  });

  it("for a member on the try page, offers Submit, not an account", () => {
    show(["watermelon"], true);

    expect(screen.getByRole("button", { name: "Submit" })).toBeTruthy();
    expect(
      screen.queryByRole("link", { name: "Create an account" }),
    ).toBeNull();
    // still the fixed problem, on its samples only
    expect(read).toHaveBeenCalledWith(
      "/api/run/try/statement?problem=watermelon",
    );
    expect(screen.queryByLabelText("Add a case of your own")).toBeNull();
  });

  it("copies a sample's input and expected output", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    show();

    fireEvent.click(screen.getByRole("button", { name: "Copy input" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("8\n"));
    expect(await screen.findByText("Copied")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Copy expected output" }),
    );
    await waitFor(() => expect(writeText).toHaveBeenLastCalledWith("YES\n"));
  });

  describe("shortcuts", () => {
    const ctrl = { ctrlKey: true };

    it("Ctrl or Cmd with Enter runs the code, once while a run is going", async () => {
      apiFetcher.mockReturnValue(new Promise(() => {}));
      show();
      const run = screen.getByRole("button", { name: "Run" });
      expect(run.title).toContain("Ctrl + Enter");

      fireEvent.keyDown(document.body, { key: "Enter", ...ctrl });
      await screen.findByRole("button", { name: "Running…" });
      fireEvent.keyDown(document.body, { key: "Enter", ...ctrl });
      fireEvent.keyDown(document.body, { key: "Enter", metaKey: true });
      expect(apiFetcher).toHaveBeenCalledTimes(1);
    });

    it("does not run for a plain Enter, a key the editor took, or one pressed outside", () => {
      show();
      const outside = document.body.appendChild(
        document.createElement("input"),
      );
      const taken = new KeyboardEvent("keydown", {
        key: "Enter",
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      });
      taken.preventDefault();

      fireEvent.keyDown(document.body, { key: "Enter" });
      fireEvent(document.body, taken);
      fireEvent.keyDown(outside, { key: "Enter", ...ctrl });
      expect(apiFetcher).not.toHaveBeenCalled();
      outside.remove();
    });

    it("Ctrl with ` goes round the panels, and with Shift back", () => {
      show();
      const panel = () =>
        document.activeElement?.closest("section")?.getAttribute("aria-label");
      const press = (more = {}) => {
        fireEvent.keyDown(document.activeElement!, {
          code: "Backquote",
          ...ctrl,
          ...more,
        });
        return panel();
      };

      expect([press(), press(), press(), press()]).toEqual([
        "Code",
        "Test cases",
        "Problem",
        "Code",
      ]);
      expect(press({ shiftKey: true })).toBe("Problem");
      expect(press({ shiftKey: true })).toBe("Test cases");
    });
  });
});
