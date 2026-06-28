import type { LoopNode, Routine, StepNode, TimerNode } from "./types";

export const makeId = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

export const createStep = (
  name = "Work",
  durationSeconds = 30,
  color = "#1ec8c8",
): StepNode => ({
  id: makeId(),
  type: "step",
  name,
  durationSeconds,
  color,
  soundEnabled: true,
  motivatorEnabled: true,
});

export const createLoop = (
  name = "Round",
  repeatCount = 3,
  children: TimerNode[] = [createStep("Work", 30), createStep("Rest", 15, "#38bdf8")],
): LoopNode => ({
  id: makeId(),
  type: "loop",
  name,
  repeatCount,
  children,
});

export const createRoutine = (name = "My Routine", nodes: TimerNode[] = []): Routine => ({
  id: makeId(),
  name,
  nodes,
  initialDelaySeconds: 5,
  soundEnabled: true,
  motivatorEnabled: true,
});

export const templates: Routine[] = [
  createRoutine("Tabata", [
    createLoop("Tabata", 8, [
      createStep("Work", 20, "#1ec8c8"),
      createStep("Rest", 10, "#38bdf8"),
    ]),
  ]),
  createRoutine("Classic HIIT", [
    createLoop("HIIT Round", 10, [
      createStep("Work", 40, "#1ec8c8"),
      createStep("Rest", 20, "#38bdf8"),
    ]),
  ]),
  createRoutine("EMOM 10 min", [
    createLoop("Minute", 10, [
      createStep("Move", 45, "#1ec8c8"),
      createStep("Reset", 15, "#38bdf8"),
    ]),
  ]),
  createRoutine("Breathing 4-7-8", [
    createLoop("Breath Cycle", 4, [
      createStep("Inhale", 4, "#1ec8c8"),
      createStep("Hold", 7, "#facc15"),
      createStep("Exhale", 8, "#38bdf8"),
    ]),
  ]),
  createRoutine("Custom Pool HIIT", [
    createStep("Warm Up Swim", 120, "#38bdf8"),
    createLoop("Main Set", 6, [
      createStep("Sprint Lap", 30, "#1ec8c8"),
      createStep("Easy Swim", 45, "#38bdf8"),
    ]),
    createStep("Cool Down", 120, "#a78bfa"),
  ]),
];

export const starterRoutine = createRoutine("Morning HIIT", [
  createStep("Warm Up", 60, "#38bdf8"),
  createLoop("Round", 4, [
    createStep("Push", 35, "#1ec8c8"),
    createStep("Recover", 20, "#38bdf8"),
  ]),
  createStep("Cool Down", 60, "#a78bfa"),
]);

export function cloneRoutine(routine: Routine): Routine {
  return {
    ...routine,
    id: makeId(),
    nodes: cloneNodes(routine.nodes),
  };
}

function cloneNodes(nodes: TimerNode[]): TimerNode[] {
  return nodes.map((node) => {
    if (node.type === "step") {
      return {...node, id: makeId()};
    }

    return {
      ...node,
      id: makeId(),
      children: cloneNodes(node.children),
    };
  });
}
