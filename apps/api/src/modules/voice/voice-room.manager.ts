// Owns active voice rooms, participant sessions, and media resource cleanup.
import crypto from "node:crypto";
import type { types as mediasoupTypes } from "mediasoup";
import { mediasoupManager } from "../media/mediasoup.manager";
import { routerManager, type RouterManager } from "../media/router.manager";
import {
  transportService,
  type TransportService,
} from "../media/transport.service";
import type {
  MediaKind,
  ParticipantSnapshot,
  ProducerSummary,
  PublicParticipant,
  TrackSource,
} from "../media/media.types";

export interface ParticipantUser {
  id: string;
  name: string;
  imageUrl: string | null;
}

export interface StoredProducer {
  producer: mediasoupTypes.Producer;
  kind: MediaKind;
  source: TrackSource;
  paused: boolean;
}

export interface ParticipantSession {
  participantId: string;
  userId: string;
  name: string;
  imageUrl: string | null;
  socketId: string;
  channelId: string;
  audioMuted: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
  producers: Map<string, StoredProducer>;
  consumers: Map<string, mediasoupTypes.Consumer>;
  joinedAt: Date;
}

export interface ReplacedSessionInfo {
  channelId: string;
  participantId: string;
  socketId: string;
  reason: "NEW_SESSION" | "CHANNEL_SWITCH";
}

export class VoiceRoomManager {
  // channelId -> (participantId -> session)
  private readonly rooms = new Map<string, Map<string, ParticipantSession>>();
  // One active session per user across all voice channels
  private readonly activeUserSession = new Map<
    string,
    { channelId: string; participantId: string; socketId: string }
  >();
  // Reverse lookup for disconnect cleanup
  private readonly socketSession = new Map<
    string,
    { channelId: string; participantId: string }
  >();

  constructor(
    private readonly routers: RouterManager,
    private readonly transports: TransportService,
  ) {
    mediasoupManager.onWorkerDied(() => {
      this.rooms.clear();
      this.activeUserSession.clear();
      this.socketSession.clear();
    });
  }

  async joinRoom(input: {
    channelId: string;
    user: ParticipantUser;
    socketId: string;
  }): Promise<{
    session: ParticipantSession;
    router: mediasoupTypes.Router;
    participants: ParticipantSnapshot[];
    existingProducers: ProducerSummary[];
    replacedSession: ReplacedSessionInfo | null;
    isRejoin: boolean;
  }> {
    let router = await this.routers.getOrCreateRouter(input.channelId);
    if (router.closed) {
      // Last participant left while we were awaiting the router
      router = await this.routers.getOrCreateRouter(input.channelId);
    }

    const existing = this.activeUserSession.get(input.user.id);
    if (
      existing &&
      existing.socketId === input.socketId &&
      existing.channelId === input.channelId
    ) {
      const sameSession = this.rooms
        .get(input.channelId)
        ?.get(existing.participantId);
      if (sameSession) {
        const snapshot = this.getRoomSnapshot(input.channelId);
        return {
          session: sameSession,
          router,
          participants: snapshot.participants,
          existingProducers: snapshot.existingProducers,
          replacedSession: null,
          isRejoin: true,
        };
      }
    }

    let replacedSession: ReplacedSessionInfo | null = null;
    if (existing) {
      const reason =
        existing.channelId === input.channelId ? "NEW_SESSION" : "CHANNEL_SWITCH";
      this.leaveRoom({
        channelId: existing.channelId,
        participantId: existing.participantId,
        socketId: existing.socketId,
      });
      replacedSession = {
        channelId: existing.channelId,
        participantId: existing.participantId,
        socketId: existing.socketId,
        reason,
      };
    }

    // Replacing the user's own session may have emptied and closed this channel's router
    if (router.closed) {
      router = await this.routers.getOrCreateRouter(input.channelId);
    }

    const session: ParticipantSession = {
      participantId: crypto.randomUUID(),
      userId: input.user.id,
      name: input.user.name,
      imageUrl: input.user.imageUrl,
      socketId: input.socketId,
      channelId: input.channelId,
      audioMuted: true,
      videoEnabled: false,
      screenSharing: false,
      producers: new Map(),
      consumers: new Map(),
      joinedAt: new Date(),
    };

    let room = this.rooms.get(input.channelId);
    if (!room) {
      room = new Map();
      this.rooms.set(input.channelId, room);
    }
    room.set(session.participantId, session);
    this.activeUserSession.set(input.user.id, {
      channelId: input.channelId,
      participantId: session.participantId,
      socketId: input.socketId,
    });
    this.socketSession.set(input.socketId, {
      channelId: input.channelId,
      participantId: session.participantId,
    });

    const snapshot = this.getRoomSnapshot(input.channelId);
    return {
      session,
      router,
      participants: snapshot.participants,
      existingProducers: snapshot.existingProducers,
      replacedSession,
      isRejoin: false,
    };
  }

  leaveRoom(input: {
    channelId: string;
    participantId?: string;
    socketId?: string;
  }): {
    removed: ParticipantSession | null;
    roomClosed: boolean;
    remainingCount: number;
  } {
    const room = this.rooms.get(input.channelId);
    if (!room) {
      return { removed: null, roomClosed: false, remainingCount: 0 };
    }

    let session: ParticipantSession | undefined;
    if (input.participantId) {
      session = room.get(input.participantId);
    } else if (input.socketId) {
      const pointer = this.socketSession.get(input.socketId);
      if (pointer?.channelId === input.channelId) {
        session = room.get(pointer.participantId);
      }
    }

    // Ignore delayed disconnects from a socket that no longer owns this session
    if (!session || (input.socketId && session.socketId !== input.socketId)) {
      return { removed: null, roomClosed: false, remainingCount: room.size };
    }

    this.closeSessionResources(session);
    room.delete(session.participantId);

    const active = this.activeUserSession.get(session.userId);
    if (active?.participantId === session.participantId) {
      this.activeUserSession.delete(session.userId);
    }
    this.socketSession.delete(session.socketId);

    let roomClosed = false;
    if (room.size === 0) {
      this.rooms.delete(input.channelId);
      this.routers.closeRouter(input.channelId);
      roomClosed = true;
    }

    return { removed: session, roomClosed, remainingCount: room.size };
  }

  leaveBySocketId(socketId: string): {
    channelId: string;
    removed: ParticipantSession;
    roomClosed: boolean;
    remainingCount: number;
  } | null {
    const pointer = this.socketSession.get(socketId);
    if (!pointer) return null;

    const result = this.leaveRoom({
      channelId: pointer.channelId,
      participantId: pointer.participantId,
      socketId,
    });
    if (!result.removed) return null;

    return { channelId: pointer.channelId, ...result, removed: result.removed };
  }

  getSessionBySocket(
    channelId: string,
    socketId: string,
  ): ParticipantSession | undefined {
    const pointer = this.socketSession.get(socketId);
    if (!pointer || pointer.channelId !== channelId) return undefined;
    return this.rooms.get(channelId)?.get(pointer.participantId);
  }

  getRoomSnapshot(channelId: string): {
    participants: ParticipantSnapshot[];
    existingProducers: ProducerSummary[];
  } {
    const room = this.rooms.get(channelId);
    if (!room) return { participants: [], existingProducers: [] };

    const participants: ParticipantSnapshot[] = [];
    const existingProducers: ProducerSummary[] = [];

    for (const session of room.values()) {
      const tracks = Array.from(session.producers.values()).map((p) => {
        existingProducers.push({
          participantId: session.participantId,
          producerId: p.producer.id,
          kind: p.kind,
          source: p.source,
          paused: p.paused,
        });
        return {
          producerId: p.producer.id,
          kind: p.kind,
          source: p.source,
          paused: p.paused,
        };
      });

      participants.push({ ...this.toPublicParticipant(session), tracks });
    }

    return { participants, existingProducers };
  }

  // Omits producer IDs and RTP caps for sidebar listeners outside the call
  getPublicRoster(channelId: string): PublicParticipant[] {
    const room = this.rooms.get(channelId);
    if (!room) return [];
    return Array.from(room.values()).map((s) => this.toPublicParticipant(s));
  }

  toPublicParticipant(session: ParticipantSession): PublicParticipant {
    return {
      participantId: session.participantId,
      userId: session.userId,
      name: session.name,
      imageUrl: session.imageUrl,
      audioMuted: session.audioMuted,
      videoEnabled: session.videoEnabled,
      screenSharing: session.screenSharing,
    };
  }

  private closeSessionResources(session: ParticipantSession): void {
    for (const consumer of session.consumers.values()) {
      if (!consumer.closed) consumer.close();
    }
    session.consumers.clear();

    for (const { producer } of session.producers.values()) {
      if (!producer.closed) producer.close();
    }
    session.producers.clear();

    this.transports.closeParticipantTransports(
      session.channelId,
      session.participantId,
    );
  }
}

export const voiceRoomManager = new VoiceRoomManager(
  routerManager,
  transportService,
);
