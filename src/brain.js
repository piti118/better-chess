// Runs the engine off the main thread. `handleJob` is the worker's whole job list; the same function runs
// on the page itself if a browser refuses to start workers.
import { Engine, replay } from './engine.js';
import { chooseMove } from './opponent.js';
import { Position, PAWN, KING } from './chess.js';
import { countPieces } from './coach.js';
import { unsafeMoves } from './unsafe.js';
import { judgeLast } from './review.js';
import { methodMove, methodSlip } from './ending-method.js';

// A normal look at a position, and the longer one before the coach criticises. With hardly a piece left, what counts is
// many moves away, so the longer look goes further there.
export const REVIEW_NODES = 150000;
const LONGER = 3, ENDING_NODES = 1500000, FEW_PIECES = 2;
const isEnding = (pos) => [0, 1].flatMap((side) => countPieces(pos, side).slice(PAWN + 1, KING)).reduce((sum, n) => sum + n) <= FEW_PIECES;
export const lookNodes = (pos, nodes, isLong) => (!isLong ? nodes : isEnding(pos) ? ENDING_NODES : nodes * LONGER);

// The longest look takes a few seconds, also on an old phone. A worker still silent this long after the app came back is gone.
export const STUCK_MS = 20000;

let engine = null;
export function handleJob(request) {
  const { kind, startFen, moves, skill, isLong } = request;
  if (kind === 'judge') { const { base, ...judgement } = judgeLast(request); return judgement; } // a board does not travel
  engine ??= new Engine();
  const pos = replay(startFen, moves);
  if (kind === 'play') return chooseMove(engine, pos, skill);
  if (kind === 'unsafe') return unsafeMoves(engine, pos);
  if (kind === 'method') return methodMove(engine, pos);
  if (kind === 'slip') return methodSlip(engine, replay(startFen, moves.slice(0, -1)), pos.undoMove[pos.ply - 1]);
  const outcome = pos.outcome();
  if (outcome && outcome.winner === null) return { score: 0, pv: [] };
  const { score, pv } = engine.search(pos, { nodes: lookNodes(pos, REVIEW_NODES, isLong) });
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

  // Urgent jobs (the opponent's move, an answer the player is waiting for) jump the queue. Spare ones are only done
  // while two more workers stay free: one for the opponent, one for the next look.
  run(request, urgent = false, isSpare = false) {
    return new Promise((resolve, reject) => {
      const job = { request, resolve, reject, isSpare };
      if (urgent) this.queue.unshift(job); else this.queue.push(job);
      this.pump();
    });
  }

  // Somebody waits for a spare job after all.
  hurry(request, urgent = false) {
    const job = this.queue.find((other) => other.request === request);
    if (!job?.isSpare) return;
    job.isSpare = false;
    if (urgent) { this.queue.splice(this.queue.indexOf(job), 1); this.queue.unshift(job); }
    this.pump();
  }

  // The next job for someone who is free, or undefined. `others` is how many more are free.
  take(others) {
    const wanted = this.queue.findIndex((job) => !job.isSpare), at = wanted < 0 && others > 1 ? 0 : wanted;
    return at < 0 ? undefined : this.queue.splice(at, 1)[0];
  }

  pump() {
    if (!this.workers.length) return this.pumpHere();
    const free = this.workers.filter((slot) => !slot.job);
    free.forEach((slot, i) => {
      const job = this.take(free.length - i - 1);
      if (!job) return;
      slot.job = job;
      slot.worker.postMessage(job.request);
    });
  }

  pumpHere() {
    if (this.busy || !this.queue.some((job) => !job.isSpare)) return;
    this.busy = true;
    setTimeout(() => {
      const job = this.take(0);
      try { job.resolve(handleJob(job.request)); } catch (error) { job.reject(error); }
      this.busy = false;
      this.pumpHere();
    }, 15);
  }
}
