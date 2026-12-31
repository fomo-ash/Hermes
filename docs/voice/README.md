# Hermes voice and video handoff

Start here when taking over the foundation or adding camera and screen sharing. The first target is three workspace members talking in a persistent voice channel. A workspace member can see the roster before joining. An empty channel keeps its name and position for the next call.

| Question | Guide |
| --- | --- |
| Which parts exist and what should I implement next? | [Implementation order](#implementation-order) |
| How do joins, media subscriptions and cleanup work? | [Room and media lifecycle](./lifecycle.md) |
| What does the browser send and receive? | [Socket.IO signaling contract](./signaling.md) |
| How do I list or create channels? | [REST contract](./api.md) |

## Architecture

```mermaid
flowchart TB
    A["Browser A · mediasoup-client"] <-->|"Socket.IO signaling"| API["Hermes Express + Socket.IO"]
    B["Browser B · mediasoup-client"] <-->|"Socket.IO signaling"| API
    API -->|"Access checks and channel records"| DB[("Postgres")]
    API -->|"Manage media resources"| W["mediasoup Worker"]
    W --> R["Router for General Voice"]
    W --> S["Router for Study Lounge"]
    A <-->|"Direct WebRTC media"| R
    B <-->|"Relayed WebRTC media"| T["coturn"]
    T <-->|"Forwarded media"| R
```

The Router is the forwarding unit for a channel. The Worker is the native process that hosts Routers. In this single-API design, one in-memory registry coordinates room creation. Multiple independent API processes would need an explicit rule for which process owns each channel.

## Implementation order

At the foundation handoff, the Prisma schema, channel list/create routes, Worker lifecycle and participant registry have code. The gateway is registered but only checks for an authenticated identity. The signaling document describes the target behavior. Check the current branch before implementing each step.

The internal module is [calls](../../apps/api/src/modules/calls/). The public REST prefix stays `/api/v1/workspaces/:workspaceSlug/voice`, and socket events use `voice:*`. The [media module](../../apps/api/src/modules/media/) owns reusable mediasoup operations.

| Step | File or directory | Deliverable and verification |
| --- | --- | --- |
| 1 | [router.manager.ts](../../apps/api/src/modules/media/router.manager.ts) | Empty at handoff. Export RouterManager and routerManager. Supply getOrCreateRouter(channelId) and closeRouter(channelId). Test simultaneous joins and retry after creation failure. |
| 2 | [transport.service.ts](../../apps/api/src/modules/media/transport.service.ts) | Empty at handoff. Export TransportService and transportService. Implement create, connect and closeParticipantTransports(channelId, participantId). Verify ownership and direction. |
| 3 | [call-room.manager.ts](../../apps/api/src/modules/calls/call-room.manager.ts) | Exercise joinRoom, leaveRoom, leaveBySocketId, getRoomSnapshot and getPublicRoster. Assert a delayed disconnect cannot evict a replacement. |
| 4 | [call.service.ts](../../apps/api/src/modules/calls/call.service.ts) and [call.gateway.ts](../../apps/api/src/modules/calls/call.gateway.ts) | Extend existing REST service logic with live access checks. Register validated handlers, acknowledgments, room broadcasts and disconnect cleanup. |
| 5 | Proposed apps/web/features/voice/ | Reuse [SocketProvider](../../apps/web/providers/SocketProvider.tsx). Keep call state at workspace scope. Add sidebar Join, Leave and roster, load the Device and bind transport callbacks. Verify navigating to chat preserves the call. |
| 6 | Proposed media/producer.service.ts and media/consumer.service.ts | Share publish, subscribe and close operations across track sources. Verify two-way audio, then integrate camera and screen sharing. |

## What to agree on before splitting branches

- **Foundation and audio owner** maintains the Worker, Routers, transports, authorization, shared signaling, track registration, recovery, coturn, microphone controls and remote audio playback.
- **Video owner** implements camera and screen capture, server-side source validation and limits, independent video cleanup, subscription choices, participant tiles, presenter view and quality controls. Start with the [sample join response](./signaling.md#example-voicejoin-acknowledgment-sample-snapshot-for-parallel-video-work).
- **Both** review the source labels and ownership checks. A single participant can publish microphone, camera and screen simultaneously. A browser stopping a share should close only that screen Producer. Test all three together after audio works.

## Verify a checkout

From the repository root, use the workspace's pinned pnpm version. Set up local environment variables and a development database following [the API configuration](../../apps/api/src/config/env.ts). Check the target before deploying any pending migrations.

```sh
pnpm install --frozen-lockfile
pnpm --filter api exec prisma generate
pnpm --filter api exec prisma migrate status
pnpm --filter api exec tsc --noEmit
pnpm --filter web check-types
```

At handoff the API typecheck reports four missing exports from steps 1 and 2. Recheck after both are implemented. Start the API and web in separate terminals with `pnpm --filter api dev` and `pnpm --filter web dev`. Verify the Worker PID at startup and clean exit on shutdown. Check the same behavior in the [API image](../../apps/api/Dockerfile).

For media connectivity, review MEDIASOUP_LISTEN_IP, MEDIASOUP_ANNOUNCED_ADDRESS, MEDIASOUP_RTC_MIN_PORT and MEDIASOUP_RTC_MAX_PORT in [media.config.ts](../../apps/api/src/modules/media/media.config.ts). The browser needs a reachable advertised address. Expose the configured media ports through the host firewall and container mapping. See [network checks](./lifecycle.md#network-paths-and-turn-verification).

## Handoff gates

1. **Foundation:** Two browsers join simultaneously, see the same roster and share a Router. An outsider is denied. Closing the last tab releases the Router. Channel listing still returns the channel.
2. **Audio:** Three browsers exchange audio, including a late join. Mute and mic selection work. One participant refreshes while the others keep talking. Verify a forced relay on another network.
3. **Video integration:** Camera and screen can coexist. Stop sharing via browser controls, then disable camera. Verify microphone audio continues and remote tiles disappear independently.

Record the tested commit, OS/browser, network setup, selected ICE path and failures in the handoff PR. These gates describe expected behavior.
