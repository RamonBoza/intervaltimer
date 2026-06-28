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
      <header className="app-header">
        <button className="header-icon" aria-label="Menu">
          =
        </button>
        <div className="brand-lockup">Interval Timer Pro</div>
        <button className="header-icon" aria-label="Settings">
          *
        </button>
      </header>

      {screen === "builder" && (
        <RoutineBuilder
          routine={routine}
          totalDuration={totalDuration}
          stepCount={steps.length}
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

      <nav className="bottom-nav" aria-label="Main screens">
        <button className={screen === "builder" ? "active" : ""} onClick={() => setScreen("builder")}>
          <span>Build</span>
          Builder
        </button>
        <button className={screen === "player" ? "active" : ""} onClick={() => setScreen("player")}>
          <span>Time</span>
          Timer
        </button>
        <button className={screen === "templates" ? "active" : ""} onClick={() => setScreen("templates")}>
          <span>Grid</span>
          Templates
        </button>
      </nav>
    </main>
  );
}

function RoutineBuilder({
  routine,
  totalDuration,
  stepCount,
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
  stepCount: number;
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
      <div className="builder-hero">
        <label className="field-label" htmlFor="routine-name">
          Routine name
        </label>
        <input
          id="routine-name"
          aria-label="Routine name"
          className="routine-title"
          value={routine.name}
          onChange={(event) => onRoutineChange({...routine, name: event.target.value})}
        />
        <div className="hero-rule" />
        <div className="routine-metrics">
          <span>{stepCount} steps</span>
          <span>{formatTime(totalDuration)}</span>
        </div>
      </div>

      <div className="settings-strip">
        <label>
          <span>5s Delay</span>
          <input
            type="checkbox"
            checked={routine.initialDelaySeconds > 0}
            onChange={(event) =>
              onRoutineChange({...routine, initialDelaySeconds: event.target.checked ? 5 : 0})
            }
          />
        </label>
        <label>
          <span>Sound</span>
          <input
            type="checkbox"
            checked={routine.soundEnabled}
            onChange={(event) => onRoutineChange({...routine, soundEnabled: event.target.checked})}
          />
        </label>
        <label>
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
          Start Workout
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
      <article className="node-card step-card" style={{borderLeftColor: node.color ?? "#4deee0"}}>
        <div className="card-row">
          <div className="drag-handle">::</div>
          <input
            aria-label="Step name"
            className="node-name"
            value={node.name}
            onChange={(event) => onUpdate(node.id, {name: event.target.value})}
          />
          <div className="icon-actions">
            <button aria-label="Move up" onClick={() => onMove(node.id, -1)}>
              Up
            </button>
            <button aria-label="Move down" onClick={() => onMove(node.id, 1)}>
              Down
            </button>
            <button aria-label="Delete" onClick={() => onDelete(node.id)}>
              x
            </button>
          </div>
        </div>
        <div className="duration-controls">
          <button onClick={() => onUpdate(node.id, {durationSeconds: Math.max(1, node.durationSeconds - 5)})}>
            -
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
            value={node.color ?? "#4deee0"}
            onChange={(event) => onUpdate(node.id, {color: event.target.value})}
          />
        </div>
      </article>
    );
  }

  return (
    <article className="node-card loop-card" style={{marginLeft: `${Math.min(level, 3) * 8}px`}}>
      <div className="card-row">
        <div className="drag-handle">::</div>
        <input
          aria-label="Loop name"
          className="node-name loop-name"
          value={node.name}
          onChange={(event) => onUpdate(node.id, {name: event.target.value})}
        />
        <div className="repeat-badge">{node.repeatCount}x repeats</div>
        <div className="icon-actions">
          <button aria-label="Move up" onClick={() => onMove(node.id, -1)}>
            Up
          </button>
          <button aria-label="Move down" onClick={() => onMove(node.id, 1)}>
            Down
          </button>
          <button aria-label="Delete" onClick={() => onDelete(node.id)}>
            x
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
        <button onClick={() => onAddStep(node.id)}>Add Step</button>
        <button onClick={() => onAddLoop(node.id)}>Add Loop</button>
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
  const stepProgress = currentStep ? 1 - remaining / currentStep.durationSeconds : 0;
  const ringProgress = Math.max(0.02, Math.min(1, stepProgress));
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
        <p className="step-chip">
          {status === "delay" ? "Starting in" : `Step ${steps.length ? index + 1 : 0} of ${steps.length}`}
        </p>
        <h1>{status === "delay" ? "Get Ready" : currentStep?.name ?? "No steps"}</h1>
        <p className="context-line">{currentStep?.context.join(" / ") || "Ready"}</p>
        <div
          className="timer-ring"
          style={{background: `conic-gradient(#4deee0 ${ringProgress * 360}deg, #172132 0deg)`}}
        >
          <div className="timer-ring-inner">
            <div className="timer-value">{status === "delay" ? delayRemaining : formatTime(remaining)}</div>
            <div className="next-pill">
              <span>Next up</span>
              <strong>{nextStep?.name ?? "Finish"}</strong>
            </div>
          </div>
        </div>
        <div className="progress-text">
          {steps.length > 0 ? `${Math.min(index + 1, steps.length)} / ${steps.length}` : "0 / 0"}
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
          className="play-action"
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

      <div className="settings-strip">
        <label>
          <span>Sound</span>
          <input type="checkbox" checked={soundEnabled} onChange={(event) => setSoundEnabled(event.target.checked)} />
        </label>
        <label>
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
      <div className="templates-intro">
        <h1>Workout Templates</h1>
        <p>Choose a preset routine to start your session instantly.</p>
      </div>
      {templates.map((template) => {
        const steps = flattenRoutine(template);
        const category = getTemplateCategory(template.name);

        return (
          <article className="template-card" key={template.name}>
            <div>
              <div className="template-meta">
                <span>{category}</span>
                <span>{formatTime(getTotalDuration(steps))}</span>
              </div>
              <h2>{template.name}</h2>
              <p>{steps.length} steps. Load this routine and tune it for your workout.</p>
            </div>
            <button className="primary-action" onClick={() => onLoad(template)}>
              Load Template
            </button>
          </article>
        );
      })}
    </section>
  );
}

function getTemplateCategory(name: string) {
  if (name.includes("Tabata")) {
    return "High Intensity";
  }
  if (name.includes("HIIT")) {
    return "Strength";
  }
  if (name.includes("EMOM")) {
    return "Stamina";
  }
  if (name.includes("Breathing")) {
    return "Recovery";
  }
  return "Custom";
}

export default App;
