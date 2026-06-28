import { describe, expect, it } from "vitest";
import { createLoop, createRoutine, createStep } from "./routines";
import { flattenRoutine, formatTime, getRemainingDuration, getTotalDuration } from "./timerEngine";

describe("timerEngine", () => {
  it("flattens nested loops in execution order", () => {
    const routine = createRoutine("Nested", [
      createLoop("Outer", 2, [
        createStep("A", 10),
        createLoop("Inner", 2, [createStep("B", 5)]),
      ]),
    ]);

    const steps = flattenRoutine(routine);

    expect(steps.map((step) => step.name)).toEqual(["A", "B", "B", "A", "B", "B"]);
    expect(steps[1].context).toEqual(["Outer 1/2", "Inner 1/2"]);
    expect(getTotalDuration(steps)).toBe(40);
  });

  it("calculates remaining time from the current step", () => {
    const routine = createRoutine("Simple", [createStep("A", 10), createStep("B", 5)]);
    const steps = flattenRoutine(routine);

    expect(getRemainingDuration(steps, 0, 4)).toBe(9);
  });

  it("formats time as minutes and seconds", () => {
    expect(formatTime(65)).toBe("1:05");
    expect(formatTime(0)).toBe("0:00");
  });
});
