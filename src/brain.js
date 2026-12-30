// Runs the engine off the main thread. `handleJob` is the worker's whole job list; the same function runs
// on the page itself if a browser refuses to start workers.
import { Engine, replay } from './engine.js';
import { chooseMove } from './opponent.js';
import { Position } from './chess.js';
import { unsafeMoves } from './unsafe.js';

// A normal look at a position, and the longer one before the coach criticises.
export const REVIEW_NODES = 150000, CARE_NODES = 450000;

// The longest look takes a few seconds, also on an old phone. A worker still silent this long after the app came back is gone.
export const STUCK_MS = 20000;

let engine = null;
export function handleJob({ kind, startFen, moves, skill, nodes }) {
  engine ??= new Engine();
  const pos = replay(startFen, moves);
  if (kind === 'play') return chooseMove(engine, pos, skill);
  if (kind === 'unsafe') return unsafeMoves(engine, pos);
  const outcome = pos.outcome();
  if (outcome && outcome.winner === null) return { score: 0, pv: [] };
  const { score, pv } = engine.search(pos, { nodes: nodes ?? REVIEW_NODES });
  return { score, pv: pv.slice(0, 12) };
}

export class Brain {
  constructor(workerSource) {
    this.queue = []; this.workers = []; this.nextId = 1; this.source = workerSource;
    const cores = globalThis.navigator?.hardwareConcurrency || 2;
    this.size = Math.min(3, Math.max(1, cores - 1));
    try { for (let i = 0; i < this.size; i++) this.addWorker(); } catch { this.workers = []; }
  }

  addWorker() {
    const url = URL.createObjectURL(new Blob([this.source], { type: 'text/javascript' }));
    const slot = { worker: new Worker(url), job: null };
    slot.worker.onmessage = ({ data }) => {
      const { job } = slot;
      slot.job = null;
      if (data.error) job.reject(new Error(data.error)); else job.resolve(data.result);
      this.pump();
    };
    slot.worker.onerror = () => {
      // The worker could not start or broke: put its job back and carry on without it.
      this.workers = this.workers.filter((other) => other !== slot);
      if (slot.job) this.queue.unshift(slot.job);
      this.pump();
    };
    this.workers.push(slot);
  }

  // The app is back in front. A phone that was locked may have dropped a worker without a word: its job goes to a new one.
  wake() {
    for (const slot of this.workers) {
      const { job } = slot;
      if (job) setTimeout(() => {
        if (slot.job !== job || !this.workers.includes(slot)) return;
        slot.worker.terminate();
        this.workers = this.workers.filter((other) => other !== slot);
        this.queue.unshift(job);
        try { this.addWorker(); } catch { /* the others, or the page itself, take over */ }
        this.pump();
      }, STUCK_MS);
    }
  }

  // Urgent jobs (the opponent's move, an answer the player is waiting for) jump the queue.
  run(request, urgent = false) {
    return new Promise((resolve, reject) => {
      const job = { request, resolve, reject };
      if (urgent) this.queue.unshift(job); else this.queue.push(job);
      this.pump();
    });
  }

  pump() {
    if (!this.workers.length) return this.pumpHere();
    for (const slot of this.workers) {
      if (slot.job || !this.queue.length) continue;
      slot.job = this.queue.shift();
      slot.worker.postMessage(slot.job.request);
    }
  }

  pumpHere() {
    if (this.busy || !this.queue.length) return;
    this.busy = true;
    setTimeout(() => {
      const job = this.queue.shift();
      try { job.resolve(handleJob(job.request)); } catch (error) { job.reject(error); }
      this.busy = false;
      this.pumpHere();
    }, 15);
  }
}
