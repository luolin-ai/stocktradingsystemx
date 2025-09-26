import { EventEmitter } from 'events';

export type StepEvent = { name: string; deltaMs: number; totalMs: number };

type RunState = {
  emitter: EventEmitter;
  steps: StepEvent[];
  done: boolean;
};

const runs = new Map<string, RunState>();

export function startRun(runId: string) {
  let st = runs.get(runId);
  if (!st) {
    st = { emitter: new EventEmitter(), steps: [], done: false };
    st.emitter.setMaxListeners(1000);
    runs.set(runId, st);
  }
  return st;
}

export function pushStep(runId: string, step: StepEvent) {
  const st = startRun(runId);
  st.steps.push(step);
  setImmediate(() => st.emitter.emit('step', step));
}

export function finishRun(runId: string) {
  const st = startRun(runId);
  st.done = true;
  setImmediate(() => st.emitter.emit('done'));
}

export function getSnapshot(runId: string) {
  const st = startRun(runId);
  return { steps: [...st.steps], done: st.done };
}

export function subscribe(runId: string, onStep: (s: StepEvent) => void, onDone: () => void) {
  const st = startRun(runId);
  st.emitter.on('step', onStep);
  st.emitter.on('done', onDone);
  return () => {
    try { st.emitter.off('step', onStep); } catch {}
    try { st.emitter.off('done', onDone); } catch {}
  };
} 