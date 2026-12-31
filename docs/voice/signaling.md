# Voice & Video Channels — Socket.IO Signaling Contract

Shared contract between the **audio/foundation** workstream and the **camera/screen-share** workstream.
For durable REST endpoints (listing/creating channels and TURN credentials), see [api.md](./api.md).

All signaling runs over the existing authenticated Socket.IO server (`apps/api/src/lib/socket.ts`). Socket.IO carries **control messages only** — audio and video packets flow over WebRTC directly between the browser and the mediasoup Worker (or via coturn when relayed).

---

## 1. Settled Design Decisions

| Topic | Decision | Notes |
|---|---|---|
| **Room key** | `channelId` | Persistent `VoiceChannel.id` UUID is used directly as the runtime room key. |
| **Multiple tabs / devices** | **One active voice session per `userId`** (Discord-style) | A user cannot appear twice or hear echo. Joining from a new tab/socket replaces the previous session (server cleans up the old session and sends `voice:session:replaced` to the old socket). Joining a different channel moves the user cleanly. |
| **Reconnect grace** | Immediate cleanup (Session 1) | WebRTC transports cannot be restored after a socket drop. On reconnect, the client re-authorizes, rejoins, and rebuilds from a fresh snapshot. *(Short bounded grace may be evaluated in Session 2 if UX requires it.)* |
| **Mute semantics** | Local `track.enabled = false` **AND** server `producer.pause()` | Stops outgoing audio locally and stops SFU forwarding. Unmute reverses both and broadcasts `voice:participant:state`. |
| **Camera & screen limits** | Max **1 active camera** and **1 active screen share** per participant | Both use `kind: "video"`; `source` distinguishes them so screen sharing never replaces or corrupts camera publishing. |
| **Router codecs** | Audio: `audio/opus` (`48000` Hz, `2` ch) · Video: `video/VP8` (`90000` Hz) + `video/H264` (`90000` Hz, `packetization-mode=1`, `profile-level-id=42e01f`) | Confirmed against installed `mediasoup` version before Session 2 video work. |
| **Consumer creation** | Client-initiated from `existingProducers` + `voice:producer:available` | Server validates access + `router.canConsume()`, creates the Consumer **paused**, returns parameters; client creates browser Consumer and calls `voice:consumer:resume`. |
| **Transports** | Separate `send` and `recv` `WebRtcTransport` per participant | One transport of each direction per active session. |
| **Docker base image** | Plan to switch `apps/api/Dockerfile` from `node:22-alpine` to `node:22-bookworm-slim` | Avoids musl native build failures for mediasoup's prebuilt Worker binary. |

> Decisions can be revised by updating this file and notifying both contributors before changing payloads.

---

## 2. Identity Model

| Identifier | Meaning | Lifetime | Source |
|---|---|---|---|
| `userId` | Authenticated Hermes account | Permanent (DB UUID) | `socket.data.userId` (set by `socketMiddleware`; **never** trusted from client payload) |
| `participantId` | One active voice-channel session | One join → leave / disconnect / replacement | Server-generated UUID |
| `socketId` | Current Socket.IO connection | One socket connection | `socket.id` |
| `channelId` | Persistent voice channel (also room key) | Permanent (DB UUID) | `VoiceChannel.id` |

**Stale-disconnect invariant:** Cleanup checks `session.socketId === disconnectingSocketId` (and `session.participantId`) so a delayed disconnect from an old tab or dropped socket can **never** remove a newer session.

---

## 3. Track `kind` vs `source`

- **`kind`** (`"audio" | "video"`): RTP media type used by WebRTC and mediasoup for codec negotiation and forwarding.
- **`source`** (`"microphone" | "camera" | "screen"`): Application-level meaning of the track.

| Source | `kind` | Owner |
|---|---|---|
| `"microphone"` | `"audio"` | Audio/foundation workstream |
| `"camera"` | `"video"` | Video/screen workstream |
| `"screen"` | `"video"` | Video/screen workstream |

Because both camera and screen share have `kind: "video"`, `source` is required on every Producer announcement, track summary, and Consumer creation response.

---

## 4. Acknowledgment & Error Envelope

Every Client → Server request receives a Socket.IO acknowledgment:

```ts
type VoiceErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "CHANNEL_NOT_FOUND"
  | "INVALID_PAYLOAD"
  | "ALREADY_IN_CHANNEL"
  | "NOT_IN_CHANNEL"
  | "SESSION_REPLACED"
  | "TRANSPORT_NOT_FOUND"
  | "TRANSPORT_DIRECTION_MISMATCH"
  | "PRODUCER_NOT_FOUND"
  | "PRODUCER_LIMIT_EXCEEDED"
  | "CONSUMER_NOT_FOUND"
  | "CANNOT_CONSUME"
  | "MEDIA_UNAVAILABLE"
  | "INTERNAL_ERROR";

type Ack<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: VoiceErrorCode; message: string } };
```

---

## 5. Client → Server Events

All events validate payloads with Zod and verify authenticated workspace/channel access.

| Event | Phase | Request payload | Ack `data` |
|---|---|---|---|
| `voice:workspace:subscribe` | S1 | `{ workspaceSlug: string }` | `{ channels: Array<{ channelId: string; participants: PublicParticipant[] }> }` |
| `voice:workspace:unsubscribe` | S1 | `{ workspaceSlug: string }` | `{ unsubscribed: true }` |
| `voice:join` | S1 | `{ channelId: string }` | `JoinChannelResponse` (below) |
| `voice:leave` | S1 | `{ channelId: string }` | `{ left: true }` (idempotent) |
| `voice:transport:create` | S1 | `{ channelId: string; direction: "send" \| "recv" }` | `{ transportId, iceParameters, iceCandidates, dtlsParameters, sctpParameters? }` |
| `voice:transport:connect` | S1 | `{ channelId: string; transportId: string; dtlsParameters }` | `{ connected: true }` |
| `voice:producer:create` | S2 / Video | `{ channelId: string; transportId: string; kind: "audio" \| "video"; rtpParameters; appData: { source: TrackSource } }` | `{ producerId: string }` |
| `voice:producer:pause` | S2 / Video | `{ channelId: string; producerId: string }` | `{ paused: true }` |
| `voice:producer:resume` | S2 / Video | `{ channelId: string; producerId: string }` | `{ resumed: true }` |
| `voice:producer:close` | S2 / Video | `{ channelId: string; producerId: string }` | `{ closed: true }` |
| `voice:consumer:create` | S2 / Video | `{ channelId: string; producerId: string; rtpCapabilities }` | `{ consumerId, producerId, participantId, kind, source, rtpParameters, type, producerPaused }` |
| `voice:consumer:resume` | S2 / Video | `{ channelId: string; consumerId: string }` | `{ resumed: true }` |
| `voice:consumer:close` | S2 / Video | `{ channelId: string; consumerId: string }` | `{ closed: true }` |
| `voice:participant:state` | S2 / Video | `{ channelId: string; audioMuted?: boolean; videoEnabled?: boolean; screenSharing?: boolean }` | `{ updated: true }` |

**Idempotency notes:**
- `voice:leave` returns `{ ok: true, data: { left: true } }` even if the participant already left.
- Calling `voice:join` again from the **same socket** for the same `channelId` returns the existing session snapshot rather than creating duplicate participants or transports.
- Calling `voice:join` from a **new socket** for the same `userId` closes the old session, notifies the old socket with `voice:session:replaced`, and joins the new socket.

---

## 6. Server → Client Events

| Event | Audience | Payload |
|---|---|---|
| `voice:roster:updated` | Workspace sidebar room (`workspace:${workspaceId}:voice`) | `{ channelId: string; participants: PublicParticipant[] }` |
| `voice:session:replaced` | Replaced old socket only | `{ channelId: string; reason: "NEW_SESSION" \| "CHANNEL_SWITCH" }` |
| `voice:participant:joined` | Active call room (`voice:${channelId}`) | `{ channelId: string; participant: ParticipantSnapshot }` |
| `voice:participant:left` | Active call room | `{ channelId: string; participantId: string }` |
| `voice:producer:available` | Active call room | `{ channelId: string; participantId: string; producerId: string; kind: "audio" \| "video"; source: TrackSource; paused: boolean }` |
| `voice:producer:closed` | Active call room | `{ channelId: string; participantId: string; producerId: string; source: TrackSource }` |
| `voice:participant:state` | Active call room | `{ channelId: string; participantId: string; audioMuted?: boolean; videoEnabled?: boolean; screenSharing?: boolean }` |

**Privacy boundary:** Sidebar viewers in `workspace:${workspaceId}:voice` only receive `PublicParticipant` fields (`participantId`, `userId`, `name`, `imageUrl`, `audioMuted`, `videoEnabled`, `screenSharing`). They **never** receive `routerRtpCapabilities`, transport parameters, or Producer IDs.

---

## 7. Shared Snapshot Shapes & Example `voice:join` Response

```ts
type TrackSource = "microphone" | "camera" | "screen";

interface ProducerSummary {
  participantId: string;
  producerId: string;
  kind: "audio" | "video";
  source: TrackSource;
  paused: boolean;
}

interface PublicParticipant {
  participantId: string;
  userId: string;
  name: string;
  imageUrl: string | null;
  audioMuted: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
}

interface ParticipantSnapshot extends PublicParticipant {
  tracks: Array<Omit<ProducerSummary, "participantId">>;
}
```

### Example `voice:join` acknowledgment (sample snapshot for parallel video work)

```json
{
  "ok": true,
  "data": {
    "channelId": "5b1f0f5c-3e3f-4e43-9d0d-8e5c3e1b2a10",
    "participantId": "c2f8a1d4-7b6e-4c9a-9f12-3d4e5f6a7b8c",
    "routerRtpCapabilities": {
      "codecs": [
        { "kind": "audio", "mimeType": "audio/opus", "clockRate": 48000, "channels": 2 },
        { "kind": "video", "mimeType": "video/VP8", "clockRate": 90000 }
      ],
      "headerExtensions": []
    },
    "participants": [
      {
        "participantId": "c2f8a1d4-7b6e-4c9a-9f12-3d4e5f6a7b8c",
        "userId": "u-bob",
        "name": "Bob",
        "imageUrl": null,
        "audioMuted": true,
        "videoEnabled": false,
        "screenSharing": false,
        "tracks": []
      },
      {
        "participantId": "a1b2c3d4-0000-4000-8000-000000000001",
        "userId": "u-alice",
        "name": "Alice",
        "imageUrl": null,
        "audioMuted": false,
        "videoEnabled": true,
        "screenSharing": true,
        "tracks": [
          { "producerId": "p-mic-1", "kind": "audio", "source": "microphone", "paused": false },
          { "producerId": "p-cam-1", "kind": "video", "source": "camera", "paused": false },
          { "producerId": "p-scr-1", "kind": "video", "source": "screen", "paused": false }
        ]
      }
    ],
    "existingProducers": [
      { "participantId": "a1b2c3d4-0000-4000-8000-000000000001", "producerId": "p-mic-1", "kind": "audio", "source": "microphone", "paused": false },
      { "participantId": "a1b2c3d4-0000-4000-8000-000000000001", "producerId": "p-cam-1", "kind": "video", "source": "camera", "paused": false },
      { "participantId": "a1b2c3d4-0000-4000-8000-000000000001", "producerId": "p-scr-1", "kind": "video", "source": "screen", "paused": false }
    ]
  }
}
```

---

## 8. Security & Ownership Invariants

1. Derive `userId` exclusively from `socket.data.userId`.
2. Re-check workspace membership and channel-belongs-to-workspace on join, workspace subscribe, and media operations.
3. Bind every transport, Producer, and Consumer to its owning `(channelId, participantId)`.
4. Reject cross-workspace or cross-room Consumer creation even when the caller provides a valid `producerId`.
5. Never serialize raw mediasoup class instances over Socket.IO.
6. Never log JWTs, cookies, or TURN shared secrets.
7. Clean up all participant resources idempotently on leave, disconnect, session replacement, and server shutdown.
8. Close the channel's mediasoup `Router` only when the last active participant leaves; keep the `VoiceChannel` row in PostgreSQL.

---

## 9. Ownership Boundary

| Workstream | Owns |
|---|---|
| **Foundation & Audio** | `mediasoup.manager`, `router.manager`, `transport.service`, `voice-room.manager`, `voice.gateway`, `voice.service`, shared publish/subscribe/close helpers, microphone audio backend & frontend, mute/unmute, reconnect recovery, coturn & NAT traversal |
| **Video & Screen Share** | Camera and screen-share backend validation & limits (max 1 camera, max 1 screen), source-specific lifecycle & cleanup (e.g. display track `ended`), video Consumer subscription/quality controls, video tile & screen-share stage UI |
