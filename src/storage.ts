import { starterRoutine } from "./routines";
import type { Routine } from "./types";

const storageKey = "interval-timer-pro:routine";

export function loadRoutine(): Routine {
  try {
    const saved = window.localStorage.getItem(storageKey);
    return saved ? (JSON.parse(saved) as Routine) : starterRoutine;
  } catch {
    return starterRoutine;
  }
}

export function saveRoutine(routine: Routine) {
  window.localStorage.setItem(storageKey, JSON.stringify(routine));
}
