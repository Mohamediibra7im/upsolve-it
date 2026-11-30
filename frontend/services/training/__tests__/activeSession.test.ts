import {
  reconcileSession,
  type ServerSession,
} from "@/services/training/activeSession";
import type { Training } from "@/types/Training";

const local: Training = {
  serverSessionId: "a",
  startTime: 1000,
  endTime: 5000,
  customRatings: { P1: 0, P2: 0, P3: 0, P4: 0 },
  problems: [],
  performance: 0,
};
const server = (over: Partial<ServerSession> = {}): ServerSession => ({
  _id: "a",
  startTime: 1000,
  endTime: 5000,
  problems: [],
  performance: 0,
  ...over,
});

it("picks up a session started on another device", () => {
  const got = reconcileSession(null, {
    session: server({ roomCode: "abcd1234" }),
    haveStatus: null,
  });
  expect(got).toMatchObject({ serverSessionId: "a", roomCode: "abcd1234" });
});

it("keeps its own session when the server agrees or was never told", () => {
  expect(
    reconcileSession(local, { session: server(), haveStatus: "active" }),
  ).toBe(local);
  const offline = { ...local, serverSessionId: undefined };
  expect(
    reconcileSession(offline, {
      session: server({ _id: "b" }),
      haveStatus: null,
    }),
  ).toBe(offline);
  // its last seconds: the server no longer lists it as running
  expect(reconcileSession(local, { session: null, haveStatus: "active" })).toBe(
    local,
  );
});

it("drops a session finished or discarded on another device", () => {
  expect(
    reconcileSession(local, { session: null, haveStatus: "completed" }),
  ).toBeNull();
  expect(
    reconcileSession(local, {
      session: server({ _id: "b" }),
      haveStatus: "abandoned",
    }),
  ).toMatchObject({ serverSessionId: "b" });
});

it("takes a break from another device, and keeps one the server never heard of", () => {
  expect(
    reconcileSession(local, {
      session: server({ endTime: 9000, breakUntil: 4000, breakUsedMs: 4000 }),
      haveStatus: "active",
    }),
  ).toMatchObject({ endTime: 9000, breakUntil: 4000, breakUsedMs: 4000 });
  const onBreak = { ...local, endTime: 9000, breakUsedMs: 4000 };
  expect(
    reconcileSession(onBreak, { session: server(), haveStatus: "active" }),
  ).toBe(onBreak);
});
