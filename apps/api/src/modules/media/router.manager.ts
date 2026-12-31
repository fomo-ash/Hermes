import type { types as mediasoupTypes } from "mediasoup";
import { routerMediaCodecs } from "./media.config";
import { mediasoupManager, type MediasoupManager } from "./mediasoup.manager";

// Keeps one mediasoup Router per occupied voice channel.
// Empty channels have no Router; their DB row stays untouched.
export class RouterManager {
  private readonly routers = new Map<string, mediasoupTypes.Router>();
  // Shares one in-flight creation promise when two users join an empty channel together
  private readonly pending = new Map<string, Promise<mediasoupTypes.Router>>();

  constructor(private readonly workerManager: MediasoupManager) {
    // Routers die with their Worker, so drop stale references immediately
    this.workerManager.onWorkerDied(() => {
      this.routers.clear();
      this.pending.clear();
    });
  }

  async getOrCreateRouter(channelId: string): Promise<mediasoupTypes.Router> {
    const existing = this.routers.get(channelId);
    if (existing && !existing.closed) {
      return existing;
    }
    if (existing?.closed) {
      this.routers.delete(channelId);
    }

    const inFlight = this.pending.get(channelId);
    if (inFlight) {
      return inFlight;
    }

    const createPromise = this.createRouter(channelId).finally(() => {
      // Remove on both success and failure so a failed creation can be retried
      this.pending.delete(channelId);
    });
    this.pending.set(channelId, createPromise);
    return createPromise;
  }

  getRouter(channelId: string): mediasoupTypes.Router | undefined {
    const router = this.routers.get(channelId);
    if (router && router.closed) {
      this.routers.delete(channelId);
      return undefined;
    }
    return router;
  }

  getRouterCount(): number {
    return this.routers.size;
  }

  // Safe to call even if the router is already gone or closed
  closeRouter(channelId: string): boolean {
    const router = this.routers.get(channelId);
    this.routers.delete(channelId);
    if (router && !router.closed) {
      router.close();
      console.log(`[mediasoup] Router closed (channelId=${channelId})`);
      return true;
    }
    return false;
  }

  closeAll(): void {
    for (const [channelId, router] of this.routers) {
      if (!router.closed) router.close();
      this.routers.delete(channelId);
    }
    this.pending.clear();
  }

  private async createRouter(channelId: string): Promise<mediasoupTypes.Router> {
    const worker = await this.workerManager.getOrCreateWorker();
    const router = await worker.createRouter({ mediaCodecs: routerMediaCodecs });

    // Only delete if this exact instance is still stored (avoids wiping a newer router)
    router.on("workerclose", () => {
      if (this.routers.get(channelId) === router) {
        this.routers.delete(channelId);
      }
    });

    this.routers.set(channelId, router);
    console.log(
      `[mediasoup] Router created (channelId=${channelId}, id=${router.id})`,
    );
    return router;
  }
}

export const routerManager = new RouterManager(mediasoupManager);
