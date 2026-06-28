export type TimerNode = StepNode | LoopNode;

export type StepNode = {
  id: string;
  type: "step";
  name: string;
  durationSeconds: number;
  color?: string;
  soundEnabled?: boolean;
  motivatorEnabled?: boolean;
};

export type LoopNode = {
  id: string;
  type: "loop";
  name: string;
  repeatCount: number;
  children: TimerNode[];
};

export type Routine = {
  id: string;
  name: string;
  nodes: TimerNode[];
  initialDelaySeconds: number;
  soundEnabled: boolean;
  motivatorEnabled: boolean;
};

export type ExecutableStep = {
  id: string;
  sourceId: string;
  name: string;
  durationSeconds: number;
  color?: string;
  soundEnabled: boolean;
  motivatorEnabled: boolean;
  context: string[];
};

export type PlayerStatus = "idle" | "delay" | "running" | "paused" | "complete";
