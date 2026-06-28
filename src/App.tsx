import { useEffect, useMemo, useState } from "react";
import { cloneRoutine, createLoop, createStep, templates } from "./routines";
import { loadRoutine, saveRoutine } from "./storage";
import { flattenRoutine, formatTime, getRemainingDuration, getTotalDuration } from "./timerEngine";
import type { LoopNode, Routine, StepNode, TimerNode } from "./types";

type Screen = "builder" | "player" | "templates";

type NodePatch = {
  name?: string;
  durationSeconds?: number;
  color?: string;
  soundEnabled?: boolean;
  motivatorEnabled?: boolean;
  repeatCount?: number;
  children?: TimerNode[];
};

const updateNodeList = (
  nodes: TimerNode[],
  parentId: string | null,
  updater: (nodes: TimerNode[]) => TimerNode[],
): TimerNode[] => {
  if (parentId === null) {
    return updater(nodes);
  }

  return nodes.map((node) => {
    if (node.type !== "loop") {
      return node;
    }

    if (node.id === parentId) {
      return {...node, children: updater(node.children)};
    }

    return {...node, children: updateNodeList(node.children, parentId, updater)};
  });
};

const updateNode = (nodes: TimerNode[], targetId: string, patch: NodePatch): TimerNode[] =>
  nodes.map((node) => {
    if (node.id === targetId) {
      return {...node, ...patch} as TimerNode;
    }

    if (node.type === "loop") {
      return {...node, children: updateNode(node.children, targetId, patch)};
    }

    return node;
  });

const deleteNode = (nodes: TimerNode[], targetId: string): TimerNode[] =>
  nodes
    .filter((node) => node.id !== targetId)
    .map((node) => (node.type === "loop" ? {...node, children: deleteNode(node.children, targetId)} : node));

const moveNode = (nodes: TimerNode[], targetId: string, direction: -1 | 1): TimerNode[] => {
  const index = nodes.findIndex((node) => node.id === targetId);

  if (index >= 0) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= nodes.length) {
      return nodes;
    }

    const next = [...nodes];
    const [item] = next.splice(index, 1);
    next.splice(nextIndex, 0, item);
    return next;
  }

  return nodes.map((node) =>
    node.type === "loop" ? {...node, children: moveNode(node.children, targetId, direction)} : node,
  );
};

const numberValue = (value: string, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

function App() {
  const [routine, setRoutine] = useState<Routine>(() => loadRoutine());
  const [screen, setScreen] = useState<Screen>("builder");

  const steps = useMemo(() => flattenRoutine(routine), [routine]);
  const totalDuration = useMemo(() => getTotalDuration(steps), [steps]);

  useEffect(() => {
    saveRoutine(routine);
  }, [routine]);

  const setNodes = (updater: (nodes: TimerNode[]) => TimerNode[]) => {
    setRoutine((current) => ({...current, nodes: updater(current.nodes)}));
  };

  const addStep = (parentId: string | null) => {
    setNodes((nodes) => updateNodeList(nodes, parentId, (list) => [...list, createStep()]));
  };

  const addLoop = (parentId: string | null) => {
    setNodes((nodes) => updateNodeList(nodes, parentId, (list) => [...list, createLoop()]));
  };

  const loadTemplate = (template: Routine) => {
    setRoutine(cloneRoutine(template));
    setScreen("builder");
  };

  return (
    <main className="app-shell">
      <header className="top-bar">
        <div>
          <p className="eyebrow">Interval Timer Pro</p>
          <input
            aria-label="Routine name"
            className="routine-title"
            value={routine.name}
            onChange={(event) => setRoutine({...routine, name: event.target.value})}
          />
        </div>
        <div className="summary-pill">{steps.length} steps</div>
      </header>

      <nav className="tab-bar" aria-label="Main screens">
        <button className={screen === "builder" ? "active" : ""} onClick={() => setScreen("builder")}>
          Builder
        </button>
        <button className={screen === "player" ? "active" : ""} onClick={() => setScreen("player")}>
          Timer
        </button>
        <button className={screen === "templates" ? "active" : ""} onClick={() => setScreen("templates")}>
          Templates
        </button>
      </nav>

      {screen === "builder" && (
        <RoutineBuilder
          routine={routine}
          totalDuration={totalDuration}
          onRoutineChange={setRoutine}
          onAddStep={addStep}
          onAddLoop={addLoop}
          onDelete={(id) => setNodes((nodes) => deleteNode(nodes, id))}
          onMove={(id, direction) => setNodes((nodes) => moveNode(nodes, id, direction))}
          onUpdate={(id, patch) => setNodes((nodes) => updateNode(nodes, id, patch))}
          onStart={() => setScreen("player")}
        />
      )}

      {screen === "player" && <TimerPlayer routine={routine} />}

      {screen === "templates" && <TemplatesScreen onLoad={loadTemplate} />}
    </main>
  );
}

function RoutineBuilder({
  routine,
  totalDuration,
  onRoutineChange,
  onAddStep,
  onAddLoop,
  onDelete,
  onMove,
  onUpdate,
  onStart,
}: {
  routine: Routine;
  totalDuration: number;
  onRoutineChange: (routine: Routine) => void;
  onAddStep: (parentId: string | null) => void;
  onAddLoop: (parentId: string | null) => void;
  onDelete: (id: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onUpdate: (id: string, patch: NodePatch) => void;
  onStart: () => void;
}) {
  return (
    <section className="screen-stack">
      <div className="stats-grid">
        <div className="stat-card">
          <span>Total</span>
          <strong>{formatTime(totalDuration)}</strong>
        </div>
        <label className="toggle-card">
          <span>5s Delay</span>
          <input
            type="checkbox"
            checked={routine.initialDelaySeconds > 0}
            onChange={(event) =>
              onRoutineChange({...routine, initialDelaySeconds: event.target.checked ? 5 : 0})
            }
          />
        </label>
        <label className="toggle-card">
          <span>Sound</span>
          <input
            type="checkbox"
            checked={routine.soundEnabled}
            onChange={(event) => onRoutineChange({...routine, soundEnabled: event.target.checked})}
          />
        </label>
        <label className="toggle-card">
          <span>Motivator</span>
          <input
            type="checkbox"
            checked={routine.motivatorEnabled}
            onChange={(event) => onRoutineChange({...routine, motivatorEnabled: event.target.checked})}
          />
        </label>
      </div>

      <div className="node-list">
        {routine.nodes.length === 0 ? (
          <div className="empty-panel">Add a step or loop to build your workout.</div>
        ) : (
          routine.nodes.map((node) => (
            <NodeCard
              key={node.id}
              node={node}
              level={0}
              onAddStep={onAddStep}
              onAddLoop={onAddLoop}
              onDelete={onDelete}
              onMove={onMove}
              onUpdate={onUpdate}
            />
          ))
        )}
      </div>

      <div className="sticky-actions">
        <button className="secondary-action" onClick={() => onAddStep(null)}>
          Add Step
        </button>
        <button className="secondary-action" onClick={() => onAddLoop(null)}>
          Add Loop
        </button>
        <button className="primary-action" onClick={onStart} disabled={routine.nodes.length === 0}>
          Start
        </button>
      </div>
    </section>
  );
}

function NodeCard({
  node,
  level,
  onAddStep,
  onAddLoop,
  onDelete,
  onMove,
  onUpdate,
}: {
  node: TimerNode;
  level: number;
  onAddStep: (parentId: string | null) => void;
  onAddLoop: (parentId: string | null) => void;
  onDelete: (id: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onUpdate: (id: string, patch: NodePatch) => void;
}) {
  if (node.type === "step") {
    return (
      <article className="node-card step-card" style={{borderLeftColor: node.color ?? "#1ec8c8"}}>
        <div className="card-row">
          <input
            aria-label="Step name"
            className="node-name"
            value={node.name}
            onChange={(event) => onUpdate(node.id, {name: event.target.value})}
          />
          <div className="icon-actions">
            <button aria-label="Move up" onClick={() => onMove(node.id, -1)}>
              ↑
            </button>
            <button aria-label="Move down" onClick={() => onMove(node.id, 1)}>
              ↓
            </button>
            <button aria-label="Delete" onClick={() => onDelete(node.id)}>
              ×
            </button>
          </div>
        </div>
        <div className="duration-controls">
          <button onClick={() => onUpdate(node.id, {durationSeconds: Math.max(1, node.durationSeconds - 5)})}>
            −
          </button>
          <input
            aria-label="Duration seconds"
            type="number"
            min="1"
            value={node.durationSeconds}
            onChange={(event) =>
              onUpdate(node.id, {durationSeconds: Math.max(1, numberValue(event.target.value, 1))})
            }
          />
          <button onClick={() => onUpdate(node.id, {durationSeconds: node.durationSeconds + 5})}>+</button>
          <input
            aria-label="Step color"
            className="color-swatch"
            type="color"
            value={node.color ?? "#1ec8c8"}
            onChange={(event) => onUpdate(node.id, {color: event.target.value})}
          />
        </div>
      </article>
    );
  }

  return (
    <article className="node-card loop-card" style={{marginLeft: `${Math.min(level, 3) * 8}px`}}>
      <div className="card-row">
        <input
          aria-label="Loop name"
          className="node-name"
          value={node.name}
          onChange={(event) => onUpdate(node.id, {name: event.target.value})}
        />
        <div className="icon-actions">
          <button aria-label="Move up" onClick={() => onMove(node.id, -1)}>
            ↑
          </button>
          <button aria-label="Move down" onClick={() => onMove(node.id, 1)}>
            ↓
          </button>
          <button aria-label="Delete" onClick={() => onDelete(node.id)}>
            ×
          </button>
        </div>
      </div>
      <label className="repeat-control">
        Repeat
        <input
          type="number"
          min="1"
          value={node.repeatCount}
          onChange={(event) => onUpdate(node.id, {repeatCount: Math.max(1, numberValue(event.target.value, 1))})}
        />
      </label>

      <div className="nested-list">
        {node.children.map((child) => (
          <NodeCard
            key={child.id}
            node={child}
            level={level + 1}
            onAddStep={onAddStep}
            onAddLoop={onAddLoop}
            onDelete={onDelete}
            onMove={onMove}
            onUpdate={onUpdate}
          />
        ))}
      </div>
      <div className="inline-actions">
        <button onClick={() => onAddStep(node.id)}>Add Child Step</button>
        <button onClick={() => onAddLoop(node.id)}>Add Child Loop</button>
      </div>
    </article>
  );
}

function TimerPlayer({routine}: {routine: Routine}) {
  const steps = useMemo(() => flattenRoutine(routine), [routine]);
  const [index, setIndex] = useState(0);
  const [remaining, setRemaining] = useState(steps[0]?.durationSeconds ?? 0);
  const [delayRemaining, setDelayRemaining] = useState(routine.initialDelaySeconds);
  const [status, setStatus] = useState<"idle" | "delay" | "running" | "paused" | "complete">("idle");
  const [soundEnabled, setSoundEnabled] = useState(routine.soundEnabled);
  const [motivatorEnabled, setMotivatorEnabled] = useState(routine.motivatorEnabled);

  const currentStep = steps[index];
  const nextStep = steps[index + 1];
  const totalRemaining =
    status === "delay"
      ? delayRemaining + getTotalDuration(steps)
      : getRemainingDuration(steps, index, remaining);

  useEffect(() => {
    setIndex(0);
    setRemaining(steps[0]?.durationSeconds ?? 0);
    setDelayRemaining(routine.initialDelaySeconds);
    setStatus("idle");
  }, [routine, steps]);

  useEffect(() => {
    if (status !== "running" && status !== "delay") {
      return;
    }

    const interval = window.setInterval(() => {
      if (status === "delay") {
        setDelayRemaining((value) => {
          if (value <= 1) {
            setStatus("running");
            return 0;
          }

          return value - 1;
        });
        return;
      }

      setRemaining((value) => {
        if (value > 1) {
          return value - 1;
        }

        setIndex((currentIndex) => {
          const nextIndex = currentIndex + 1;
          if (nextIndex >= steps.length) {
            setStatus("complete");
            return currentIndex;
          }

          setRemaining(steps[nextIndex].durationSeconds);
          return nextIndex;
        });

        return 0;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [status, steps]);

  const start = () => {
    if (steps.length === 0) {
      return;
    }

    if (status === "paused") {
      setStatus("running");
      return;
    }

    if (routine.initialDelaySeconds > 0 && status === "idle") {
      setDelayRemaining(routine.initialDelaySeconds);
      setStatus("delay");
      return;
    }

    setStatus("running");
  };

  const reset = () => {
    setIndex(0);
    setRemaining(steps[0]?.durationSeconds ?? 0);
    setDelayRemaining(routine.initialDelaySeconds);
    setStatus("idle");
  };

  const skip = () => {
    const nextIndex = Math.min(index + 1, steps.length - 1);
    setIndex(nextIndex);
    setRemaining(steps[nextIndex]?.durationSeconds ?? 0);
    setStatus(nextIndex === index && index === steps.length - 1 ? "complete" : "running");
  };

  const previous = () => {
    const previousIndex = Math.max(index - 1, 0);
    setIndex(previousIndex);
    setRemaining(steps[previousIndex]?.durationSeconds ?? 0);
  };

  return (
    <section className="player-screen">
      <div className="timer-panel">
        <p className="eyebrow">{status === "delay" ? "Starting in" : currentStep?.context.join(" • ") || "Ready"}</p>
        <h1>{status === "delay" ? "Get Ready" : currentStep?.name ?? "No steps"}</h1>
        <div className="timer-value">{status === "delay" ? delayRemaining : formatTime(remaining)}</div>
        <div className="progress-text">
          {steps.length > 0 ? `${Math.min(index + 1, steps.length)} / ${steps.length}` : "0 / 0"}
        </div>
        <div className="progress-track">
          <div style={{width: `${steps.length ? ((index + 1) / steps.length) * 100 : 0}%`}} />
        </div>
      </div>

      <div className="player-meta">
        <div>
          <span>Next</span>
          <strong>{nextStep?.name ?? "Finish"}</strong>
        </div>
        <div>
          <span>Total left</span>
          <strong>{formatTime(totalRemaining)}</strong>
        </div>
      </div>

      <div className="player-controls">
        <button onClick={previous} disabled={steps.length === 0}>
          Prev
        </button>
        <button
          className="primary-action"
          onClick={status === "running" || status === "delay" ? () => setStatus("paused") : start}
          disabled={steps.length === 0 || status === "complete"}
        >
          {status === "running" || status === "delay" ? "Pause" : "Play"}
        </button>
        <button onClick={skip} disabled={steps.length === 0}>
          Skip
        </button>
        <button onClick={reset}>Reset</button>
        <button onClick={() => setStatus("idle")}>Stop</button>
      </div>

      <div className="stats-grid">
        <label className="toggle-card">
          <span>Sound</span>
          <input type="checkbox" checked={soundEnabled} onChange={(event) => setSoundEnabled(event.target.checked)} />
        </label>
        <label className="toggle-card">
          <span>Motivator</span>
          <input
            type="checkbox"
            checked={motivatorEnabled}
            onChange={(event) => setMotivatorEnabled(event.target.checked)}
          />
        </label>
      </div>
    </section>
  );
}

function TemplatesScreen({onLoad}: {onLoad: (routine: Routine) => void}) {
  return (
    <section className="screen-stack">
      {templates.map((template) => {
        const steps = flattenRoutine(template);
        return (
          <article className="template-card" key={template.name}>
            <div>
              <h2>{template.name}</h2>
              <p>
                {steps.length} steps · {formatTime(getTotalDuration(steps))}
              </p>
            </div>
            <button className="primary-action" onClick={() => onLoad(template)}>
              Load
            </button>
          </article>
        );
      })}
    </section>
  );
}

export default App;
