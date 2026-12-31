# Calls and media module guide

Start with [the handoff](../handoffs/webrtc-handoff.md) for the build order. This guide follows the API files and describes where to add new behavior. The [signaling contract](./signaling.md) defines the target events, and the [lifecycle diagrams](./lifecycle.md) show their order.

## How the modules fit together

Consider two actions. Creating **General Voice** writes a workspace channel to Postgres. Joining **General Voice** opens a participant session and acquires a live Router. The same channel ID connects these two lifetimes.

```mermaid
flowchart TB
    HTTP["Workspace HTTP request"] --> Routes["call.routes → call.controller"]
    Routes --> Service["call.service"]
    Socket["Authenticated socket"] --> Gateway["call.gateway"]
    Gateway -.->|"Planned live operations"| Service
    Service -->|"Channel persistence"| Repo["call.repository"]
    Repo --> DB[("Postgres")]
    Service -.->|"Authorized join or leave"| Room["call-room.manager"]
    Room -->|"Acquire or release"| Router["router.manager"]
    Router -->|"Get Worker"| Worker["mediasoup.manager"]
    Service -.->|"Authorized transport request"| T["transport.service"]
    Room -->|"Close session transports"| T
```

Solid edges show existing code paths. Dashed edges show the signaling work to wire next. The diagram follows application calls. WebRTC packets travel along the paths in the [networking guide](./webrtc-networking.md).

## calls/ — channel access and session lifecycle

### HTTP entry points

The [workspace router](../../apps/api/src/modules/workspace/workspace.route.ts) authenticates requests and mounts the calls router at `/:workspaceSlug/voice`. See the [REST examples](./api.md) for full URLs.

| File | What it owns | Example |
| --- | --- | --- |
| [call.routes.ts](../../apps/api/src/modules/calls/call.routes.ts) | Maps HTTP methods to controllers. The child router uses mergeParams to inherit the workspace slug. | GET and POST on /channels share the same parent route. |
| [call.schema.ts](../../apps/api/src/modules/calls/call.schema.ts) | Defines Zod validation and inferred input types. | Trim the name, enforce a 64-character maximum, accept an optional nullable topic and a nonnegative integer position. |
| [call.controller.ts](../../apps/api/src/modules/calls/call.controller.ts) | Parses the request, passes the authenticated user ID and parsed values to the service, and wraps the result. | List returns 200. Create returns 201. |
| [call.service.ts](../../apps/api/src/modules/calls/call.service.ts) | Applies workspace policy and translates database errors into application errors. | Members may list channels. OWNER and ADMIN may create them. A uniqueness conflict returns 409 VOICE_CHANNEL_ALREADY_EXISTS. |
| [call.repository.ts](../../apps/api/src/modules/calls/call.repository.ts) | Runs workspace-scoped Prisma queries. | List by position then creation time. An omitted position becomes the current maximum plus one, starting at zero. |

For a change to who can create a channel, edit the service. For a change to channel ordering, edit the repository. Two concurrent appends may choose the same position because the maximum lookup and insert are separate. Test that case if strict ordering is required.

### Live call entry points

**[call.gateway.ts](../../apps/api/src/modules/calls/call.gateway.ts)** is registered by [lib/socket.ts](../../apps/api/src/lib/socket.ts) after the shared Socket.IO authentication middleware. Its current connection handler checks for identity. Add event validation, service dispatch, acknowledgments and broadcasts here. Derive the account from `socket.data.userId`. Use the socket ID to locate its active session. Restrict public roster updates to authorized viewers and send media resource IDs only to authorized call participants.

**[call.service.ts](../../apps/api/src/modules/calls/call.service.ts)** currently handles REST. For live requests, add a channel lookup in the repository and resolve workspace access from the channel before admitting a participant. For subsequent media operations, verify current access, session identity and resource ownership. The gateway should translate the result into the documented acknowledgment.

**[call-room.manager.ts](../../apps/api/src/modules/calls/call-room.manager.ts)** owns the in-memory participants and the account and socket indexes. It coordinates each participant's Producers, Consumers and transport cleanup. Its methods expect the caller to supply an authorized identity.

| Method | When to call it |
| --- | --- |
| `joinRoom` | After authorization. Inspect isRejoin and replacedSession before notifying others. Repeating the same join returns the existing session. |
| `getSessionBySocket` | Resolve the participant for a socket and channel before acting on a transport or track. |
| `getRoomSnapshot` | Rebuild a joining client's participants and existing Producers. Return only the public fields specified in the join contract, never the raw session or Router. |
| `getPublicRoster` / `toPublicParticipant` | Build sidebar updates containing names and mic, camera and sharing state. |
| `leaveRoom` / `leaveBySocketId` | Handle explicit leave, channel switches and disconnects. Use the removed session to decide whether to broadcast a departure. |

## media/ — mediasoup resources

```mermaid
flowchart LR
    W["Worker process"] --> R["Channel Router"]
    R --> S["Alice · send transport"]
    R --> B["Bob · receive transport"]
    S --> Mic["Mic Producer"]
    S --> Cam["Camera Producer"]
    S --> Screen["Screen Producer"]
    Mic -.->|"Subscribed audio"| Audio["Bob's audio Consumer"]
    Screen -.->|"Subscribed screen"| Display["Bob's screen Consumer"]
    B --> Audio
    B --> Display
```

Solid lines show resource ownership. Dashed lines show which Producer a Consumer receives. In this example Bob subscribes to audio and the screen. Alice can end the share while her camera and microphone continue.

| File | Public interface and responsibility |
| --- | --- |
| [media.config.ts](../../apps/api/src/modules/media/media.config.ts) | `workerSettings` supplies logs and ports. `routerMediaCodecs` declares Opus, VP8 and H264. `getWebRtcTransportOptions()` builds UDP and TCP listen settings. Check the announced address first if remote browsers fail to connect. |
| [media.types.ts](../../apps/api/src/modules/media/media.types.ts) | Defines MediaKind, TrackSource, TransportDirection, resource ownership metadata, public and in-room snapshots, transport parameters and typed acknowledgments. Compare these with the signaling document when changing an event. Validate incoming data at runtime as well. |
| [mediasoup.manager.ts](../../apps/api/src/modules/media/mediasoup.manager.ts) | `getOrCreateWorker()` shares a pending startup across callers. `getWorkerInfo()` reports status. `onWorkerDied()` lets dependent registries discard stale state. [server.ts](../../apps/api/src/server.ts) starts the Worker and calls `shutdown()` on exit. |
| [router.manager.ts](../../apps/api/src/modules/media/router.manager.ts) | `getOrCreateRouter(channelId)` shares an in-flight creation per channel. `getRouter()` looks up an existing Router. `getRouterCount()` helps verify cleanup. `closeRouter()` releases one channel and `closeAll()` clears the registry. Worker death clears cached and pending entries. |
| [transport.service.ts](../../apps/api/src/modules/media/transport.service.ts) | `createTransport()` stamps ownership on the server object and returns serializable parameters alongside it. Send only `params` to the browser. `getOwnedTransport()` checks channel, participant and optional direction. `connectTransport()` passes DTLS parameters to mediasoup. `closeTransport()` and `closeParticipantTransports()` release resources. |

### Example — Alice publishes a camera after joining audio

1. The gateway receives `voice:producer:create`. The service checks Alice's active session and channel access. Validate camera source, video kind and the one-camera limit.
2. The shared publish path asks the transport service for Alice's owned send transport. The client supplies a transport ID. The authenticated server session supplies participant and channel identity.
3. The shared Producer service creates the track and registers it with the session. Announce `voice:producer:available` with the source so Bob can distinguish camera from screen.
4. Bob requests a subscription. Validate the same room, his receive transport and Router compatibility. Create a paused Consumer and resume it after Bob's browser is ready.
5. When Alice disables the camera, clean up its Producer and downstream Consumers. Leave the send transport available for her microphone and screen.

The shared Producer and Consumer services and video-specific rules above are planned extensions. Coordinate their interfaces before parallel development.

## Checks for the next integration pass

- Retry a transport creation request twice. The current create method allocates a new transport per call, so enforce one per direction per session and deduplicate concurrent requests.
- Try Bob's transport ID as Alice, then try Alice's receive transport for publishing. Confirm the gateway maps ownership and direction errors to the [contract](./signaling.md) without exposing resource details.
- Disconnect during asynchronous transport creation. Recheck the session after creation and close any orphaned transport. Verify the replacement session stays active.
- Stop a Worker while a channel is occupied. Check registry cleanup, client notification and fresh join behavior. See the [lifecycle guide](./lifecycle.md) for the recovery sequence.
