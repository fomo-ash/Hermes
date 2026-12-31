import * as mediasoup from "mediasoup";
import type { types as mediasoupTypes } from "mediasoup";
import { workerSettings } from "./media.config";

type WorkerDiedListener = (workerPid: number) => void;

/**
 * Owns the single mediasoup C++ Worker OS process.
 * Node handles signaling; the Worker subprocess handles WebRTC media forwarding.
 */
export class MediasoupManager {
  private worker: mediasoupTypes.Worker | null = null;
  // Shared promise prevents concurrent callers from spawning duplicate Workers
  private initPromise: Promise<mediasoupTypes.Worker> | null = null;
  private shuttingDown = false;
  private readonly diedListeners = new Set<WorkerDiedListener>();

  // Lets router/room managers clear dead references if the Worker process crashes.
  // Returns an unsubscribe function.
  onWorkerDied(listener: WorkerDiedListener): () => void {
    this.diedListeners.add(listener);
    return () => this.diedListeners.delete(listener);
  }

  // Returns the live Worker, or spawns one if needed (safe under concurrent calls).
  async getOrCreateWorker(): Promise<mediasoupTypes.Worker> {
    if (this.shuttingDown) {
      throw new Error("MediasoupManager is shutting down");
    }

    if (this.worker && !this.worker.closed) {
      return this.worker;
    }

    if (!this.initPromise) {
      this.initPromise = this.spawnWorker().finally(() => {
        // Always clear so a failed spawn can be retried later
        this.initPromise = null;
      });
    }

    return this.initPromise;
  }

  // Read-only status for health checks/logs without spawning a Worker.
  getWorkerInfo(): { running: boolean; pid: number | null } {
    const running = Boolean(this.worker && !this.worker.closed);
    return { running, pid: running ? this.worker!.pid : null };
  }

  // Graceful shutdown for SIGTERM/SIGINT; safe to call more than once.
  async shutdown(): Promise<void> {
    this.shuttingDown = true;

    // Wait for any in-flight spawn so we don't leak an orphan C++ process
    if (this.initPromise) {
      await this.initPromise.catch(() => undefined);
    }

    if (this.worker && !this.worker.closed) {
      const pid = this.worker.pid;
      this.worker.close();
      console.log(`[mediasoup] Worker closed (pid=${pid})`);
    }

    this.worker = null;
  }

  private async spawnWorker(): Promise<mediasoupTypes.Worker> {
    const worker = await mediasoup.createWorker(workerSettings);
    this.worker = worker;

    console.log(`[mediasoup] Worker started (pid=${worker.pid})`);

    // Fired if the C++ subprocess crashes or exits unexpectedly
    worker.on("died", (error) => {
      console.error(`[mediasoup] Worker died (pid=${worker.pid}):`, error);

      // Guard so a stale Worker's event can't clear a newer replacement Worker
      if (this.worker === worker) {
        this.worker = null;
      }

      for (const listener of this.diedListeners) {
        listener(worker.pid);
      }
    });

    return worker;
  }
}

export const mediasoupManager = new MediasoupManager();
