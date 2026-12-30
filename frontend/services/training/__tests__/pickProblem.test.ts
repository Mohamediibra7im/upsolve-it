import { pickProblem } from "../pickProblem";

const problem = (contestId: number, index = "A") => ({ contestId, index });
/** Contests 1 to 100, not in order. */
const pool = Array.from({ length: 100 }, (_, i) =>
  problem(((i * 37) % 100) + 1),
);

/** Every pick of an even sweep over what `random` can give. */
const sweep = (from = pool, steps = 1000) =>
  Array.from(
    { length: steps },
    (_, i) => pickProblem(from, new Set(), () => i / steps)!.contestId,
  );
const share = (picks: number[], from: number, to: number) =>
  picks.filter((id) => id >= from && id <= to).length / picks.length;

describe("pickProblem", () => {
  it("picks newer problems more often than older ones", () => {
    const picks = sweep();
    expect(share(picks, 76, 100)).toBeCloseTo(0.44, 1);
    expect(share(picks, 1, 25)).toBeCloseTo(0.06, 1);
    expect(share(picks, 51, 100)).toBeGreaterThan(2 * share(picks, 1, 50));
  });

  it("still picks every problem, the oldest too", () => {
    expect(new Set(sweep(pool, 20_000)).size).toBe(100);
    expect(pickProblem(pool, new Set(), () => 0)).toEqual(problem(1));
    expect(pickProblem(pool, new Set(), () => 0.999999)).toEqual(problem(100));
  });

  it("leans the same way in a pool of old problems only", () => {
    const picks = sweep([problem(3), problem(1), problem(4), problem(2)]);
    expect(share(picks, 4, 4)).toBeCloseTo(0.44, 1);
    expect(share(picks, 1, 1)).toBeCloseTo(0.06, 1);
  });

  it("never gives a set the same problem twice while another is left", () => {
    const taken = new Set<string>();
    const few = [problem(7, "A"), problem(7, "B"), problem(9)];
    const set = [0.99, 0.99, 0.99].map((at) =>
      pickProblem(few, taken, () => at)!,
    );
    expect(new Set(set).size).toBe(3);
  });

  it("fills a set from a pool smaller than it, and gives nothing from an empty one", () => {
    const taken = new Set<string>();
    const set = [1, 2, 3, 4].map(() => pickProblem([problem(5)], taken));
    expect(set).toEqual(Array(4).fill(problem(5)));
    expect(pickProblem([], taken)).toBeNull();
  });

  it("leaves the pool as it was", () => {
    const before = [...pool];
    pickProblem(pool, new Set());
    expect(pool).toEqual(before);
  });
});
