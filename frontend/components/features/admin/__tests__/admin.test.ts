import { ADMIN_LINKS, areaOf } from "../areas";
import { deviceName } from "../device";
import { detailsOf, sentenceOf } from "../events";
import { healthChecks, type Health } from "../health";
import { ago, ceiling } from "../parts";

it("puts every page in its area", () => {
  expect(ADMIN_LINKS).toHaveLength(5);
  expect(areaOf("/admin/users/64b0").label).toBe("People");
  expect(areaOf("/admin/feedback").label).toBe("Messages");
  expect(areaOf("/admin/nowhere").label).toBe("Today");
});

it("says what happened without ids or the name twice", () => {
  const details = { targetUserId: "1", targetUsername: "salma", newRole: "x" };
  expect(sentenceOf("LOCK_USER", details)).toBe("locked salma");
  expect(sentenceOf("NEW_THING")).toBe("new thing");
  expect(detailsOf(details)).toBe("new role: x");
});

it("asks for a look only when something is wrong", () => {
  const now = "2026-12-29T12:00:00Z";
  const fine: Health = {
    now,
    since: now,
    database: { status: "up", latency: 2 },
    memoryMb: 1,
    lists: { codeforces: "2026-12-29T02:00:00Z", atcoder: null },
    mail: { configured: true, sent: 1, failed: 0, lastFailure: null },
    runner: {
      configured: true,
      runs: 1,
      failed: 1,
      lastFailure: { at: "2026-12-27T00:00:00Z", message: "old" },
    },
    statementsFailed: 0,
  };
  const wrong = (h: Health) =>
    healthChecks(h)
      .filter((c) => !c.good)
      .map((c) => c.key);
  expect(wrong(fine)).toEqual([]);
  expect(
    wrong({
      ...fine,
      lists: { codeforces: "2026-12-28T02:00:00Z", atcoder: null },
      mail: { ...fine.mail, configured: false },
      database: { status: "down" },
    }),
  ).toEqual(["codeforces", "mail", "database"]);
});

it("reads devices, times and chart tops", () => {
  expect(
    deviceName("Mozilla/5.0 (Windows NT 10.0) Chrome/130 Safari/537 Edg/130"),
  ).toBe("Edge on Windows");
  expect(deviceName(undefined)).toBe("Unknown device");
  expect(ago(Date.now())).toBe("just now");
  expect([0, 5, 6, 42, 195, 1001].map(ceiling)).toEqual([
    5, 5, 6, 50, 200, 2000,
  ]);
});
