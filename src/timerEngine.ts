import type { ExecutableStep, LoopNode, Routine, TimerNode } from "./types";

const clampDuration = (seconds: number) => Math.max(1, Math.round(seconds));

function flattenNode(
  node: TimerNode,
  parentContext: string[],
  routine: Routine,
  output: ExecutableStep[],
) {
  if (node.type === "step") {
    output.push({
      id: `${node.id}-${output.length}`,
      sourceId: node.id,
      name: node.name.trim() || "Untitled step",
      durationSeconds: clampDuration(node.durationSeconds),
      color: node.color,
      soundEnabled: node.soundEnabled ?? routine.soundEnabled,
      motivatorEnabled: node.motivatorEnabled ?? routine.motivatorEnabled,
      context: parentContext,
    });
    return;
  }

  flattenLoop(node, parentContext, routine, output);
}

function flattenLoop(
  loop: LoopNode,
  parentContext: string[],
  routine: Routine,
  output: ExecutableStep[],
) {
  const repeatCount = Math.max(1, Math.round(loop.repeatCount));

  for (let round = 1; round <= repeatCount; round += 1) {
    const loopLabel = `${loop.name.trim() || "Loop"} ${round}/${repeatCount}`;
    for (const child of loop.children) {
      flattenNode(child, [...parentContext, loopLabel], routine, output);
    }
  }
}

export function flattenRoutine(routine: Routine): ExecutableStep[] {
  const output: ExecutableStep[] = [];

  for (const node of routine.nodes) {
    flattenNode(node, [], routine, output);
  }

  return output;
}

export function getTotalDuration(steps: ExecutableStep[]) {
  return steps.reduce((total, step) => total + step.durationSeconds, 0);
}

export function getRemainingDuration(
  steps: ExecutableStep[],
  currentIndex: number,
  remainingInCurrentStep: number,
) {
  if (steps.length === 0 || currentIndex >= steps.length) {
    return 0;
  }

  const futureSteps = steps
    .slice(currentIndex + 1)
    .reduce((total, step) => total + step.durationSeconds, 0);

  return Math.max(0, remainingInCurrentStep) + futureSteps;
}

export function formatTime(totalSeconds: number) {
  const safeSeconds = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
