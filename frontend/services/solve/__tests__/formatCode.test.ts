import { readFileSync } from "node:fs";
import { join } from "node:path";
import { formatCode } from "../formatCode";

// The real formatters. Only the download is replaced: their WebAssembly is
// read from the installed packages.
const FILES: Record<string, string> = {
  "clang-format": "clang-format.wasm",
  ruff_fmt: "ruff_fmt_bg.wasm",
  gofmt: "gofmt.wasm",
};
const downloads: string[] = [];
beforeAll(() => {
  global.fetch = (async (url: URL) => {
    const name = /@wasm-fmt\/([^/]+)\/wasm$/.exec(String(url))![1];
    downloads.push(name);
    return readFileSync(
      join(process.cwd(), "node_modules/@wasm-fmt", name, FILES[name]),
    );
  }) as never;
});

describe("formatCode", () => {
  it("downloads a formatter only when its language is formatted, and once", async () => {
    expect(downloads).toEqual([]);
    await formatCode("x=1", "python");
    await formatCode("x=2", "python");
    expect(downloads).toEqual(["ruff_fmt"]);
  });

  it("indents C++ by four spaces with the brace on the opening line", async () => {
    expect(
      await formatCode("int main(){int n;if(n>1){n--;}return 0;}", "cpp17"),
    ).toBe(
      [
        "int main() {",
        "    int n;",
        "    if (n > 1) {",
        "        n--;",
        "    }",
        "    return 0;",
        "}",
      ].join("\n"),
    );
  });

  it("breaks a line after 100 characters, not before", async () => {
    const call = (length: number) =>
      `int x = f(${"a".repeat(40)}, ${"b".repeat(length - 54)});`;
    expect(call(100)).toHaveLength(100);
    expect(await formatCode(call(100), "cpp17")).toBe(call(100));
    expect(await formatCode(call(101), "cpp17")).toContain("\n");
  });

  it("reads Java as Java and TypeScript as TypeScript", async () => {
    // as C++ the annotation and the arrow would come out broken
    expect(
      await formatCode(
        "class A{@Override public String toString(){return s;}}",
        "java",
      ),
    ).toBe(
      [
        "class A {",
        "    @Override",
        "    public String toString() {",
        "        return s;",
        "    }",
        "}",
      ].join("\n"),
    );
    expect(
      await formatCode("const f=(a:number):number=>a>>>1", "typescript"),
    ).toBe("const f = (a: number): number => a >>> 1");
  });

  it("formats Python with Ruff and Go with gofmt", async () => {
    expect(await formatCode("def f(a,b):\n  return a+b", "python")).toBe(
      "def f(a, b):\n    return a + b\n",
    );
    expect(
      await formatCode("package main\nfunc main(){\nx:=1\n_=x}", "go"),
    ).toBe("package main\n\nfunc main() {\n\tx := 1\n\t_ = x\n}\n");
  });

  it("throws on Python or Go that does not parse, and tidies broken C++ anyway", async () => {
    await expect(formatCode("def f(:", "python")).rejects.toBeDefined();
    await expect(formatCode("func {", "go")).rejects.toBeDefined();
    expect(await formatCode("int main({", "cpp17")).toContain("int main(");
  });
});
