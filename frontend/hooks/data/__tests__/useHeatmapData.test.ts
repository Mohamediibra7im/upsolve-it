import { renderHook } from "@testing-library/react";
import { useHeatmapData } from "../useHeatmapData";

it("does not count an old session whose problems have no solved time at all", () => {
  // stored before the field existed: absent, not null
  const session = {
    _id: "s",
    endTime: Date.now(),
    problems: [{ contestId: 1, index: "A" }],
  };
  const { result } = renderHook(() => useHeatmapData([session as any]));
  expect(result.current.totalSolved).toBe(0);
});
