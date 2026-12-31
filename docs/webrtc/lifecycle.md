# Voice room and media lifecycle

Use the [implementation map](../handoffs/webrtc-handoff.md) for file ownership and the [signaling contract](./signaling.md) for exact payloads. These diagrams describe the target flow. The existing participant manager implements part of the lifecycle. Transport and media operations still need integration.

## 1. Persistent channel and live room

```mermaid
stateDiagram-v2
    [*] --> Empty: Channel created in Postgres
    Empty --> Creating: First authorized join
    Creating --> Creating: Concurrent joins await same creation
    Creating --> Empty: Creation fails and pending entry clears
    Creating --> Occupied: Router ready and first session registered
    Occupied --> Occupied: Member joins or another member stays
    Occupied --> Empty: Last session leaves and Router closes
    Occupied --> Empty: Worker dies and runtime entries are cleared
```

**Example:** Alice and Bob both click Join on General Voice. The Router manager stores the pending creation promise under the channel ID before yielding. Bob awaits the same promise. If creation fails, remove that exact promise so the next join can retry. If a newer Router replaces one that closed, a late cleanup callback must check identity before deleting the map entry.

The room manager owns the participant count. Serialize the transition from acquiring a Router to registering a session against last-leave cleanup, or reserve pending joins and release the reservation on failure. Test this race separately from simultaneous first joins.

| Lifetime | Owner | Data |
| --- | --- | --- |
| Across restarts | Postgres | Workspace, membership, VoiceChannel ID, name, topic and position |
| Worker lifetime | mediasoup manager | Native process and failure listeners |
| Occupied room | Router manager and call room manager | Router, live roster, active user and socket lookups |
| Participant session | Transport service and participant session | Send/receive transports, Producers and Consumers |
| Browser capture | Web client | Local tracks, device choices, remote playback elements |

## 2. Joining and authorizing a session

```mermaid
sequenceDiagram
    participant A as Alice
    participant G as Call gateway
    participant V as Call service
    participant R as Room and Router managers
    participant B as Bob in the room
    A->>G: voice:join with channelId
    G->>V: Validated request and authenticated socket identity
    V->>V: Resolve channel and check workspace access
    alt Access denied
        V-->>G: Access error
        G-->>A: Error acknowledgment
    else Authorized
        V->>R: joinRoom with channel, user and socket
        R->>R: Reuse or create Router and register session
        R-->>V: Session, Router, roster and existing Producers
        V-->>G: Authorized join result
        G-->>A: Join acknowledgment with Router capabilities
        G-->>B: voice:participant:joined for a new session
    end
```

Use the authenticated socket's user ID. Look up the workspace through the requested channel. Recheck access and resource ownership on each operation. A valid transport or Producer ID from a different channel must fail even when both users belong to the same workspace.

- **Same socket, same channel:** Return the current snapshot. Avoid duplicate join broadcasts and transports.
- **New socket, same account:** Replace the old session, remove the old socket from its call audience, emit `voice:session:replaced` to it and update affected rosters. A channel switch on the same socket must preserve the new session.
- **Sidebar:** Send only public roster fields to authorized workspace subscribers. Keep track IDs and transport details inside the call. Recheck access on membership removal.
- **Late join:** Register listeners before joining. Merge the join snapshot with buffered announcements by Producer ID. Discard events from obsolete sessions and account for closures arriving during setup.

## 3. Publish one microphone and receive it

```mermaid
sequenceDiagram
    participant A as Alice browser
    participant H as Hermes signaling
    participant S as mediasoup Router
    participant B as Bob browser
    A->>A: Load Device with Router RTP capabilities
    A->>H: voice:transport:create (send)
    H->>S: Create WebRtcTransport
    H-->>A: Transport parameters
    A->>A: Capture mic on user action and call produce
    A->>H: voice:transport:connect on first use
    H->>S: Connect owned transport with DTLS parameters
    H-->>A: Acknowledge connect
    A->>H: voice:producer:create (audio, microphone)
    H->>S: Publish on Alice's send transport
    H-->>A: Producer ID
    H-->>B: voice:producer:available
    B->>H: voice:consumer:create with RTP capabilities
    H->>S: Check canConsume and create paused Consumer
    H-->>B: Consumer parameters
    B->>B: Consume on receive transport and connect on first use
    B->>H: voice:consumer:resume
    H->>S: Resume forwarding
    S-->>B: WebRTC audio
```

Bob creates his receive transport using the same transport setup pattern. His first consume triggers its connect callback. Every browser must resolve or reject the corresponding mediasoup-client callback after the server acknowledgment or timeout. A roster alone proves signaling, while two-way playback verifies media delivery.

One send transport can carry mic, camera and screen. Each source has its own Producer. Each subscriber needs a Consumer for each remote track they want to receive. With three unmuted mic publishers all hearing each other, expect **three Producers and six remote Consumers**. Use that count to spot duplicate subscriptions.

## 4. Leave, reconnect and independent track cleanup

```mermaid
flowchart TD
    E["Leave, socket drop or replacement"] --> O{"Still owns this session?"}
    O -->|No| Ignore["Ignore stale cleanup"]
    O -->|Yes| X["Close Consumers, Producers and transports"]
    X --> M["Remove session maps and notify viewers"]
    M --> Q{"Room empty and no pending joins?"}
    Q -->|Yes| Close["Close Router and retain channel row"]
    Q -->|No| Keep["Keep other participants connected"]
```

On a fresh connection, reauthorize and rebuild from the current snapshot. Associate cleanup with the old socket and participant IDs. Stop browser capture on leave. If a Worker dies, invalidate dependent room and transport references, notify affected clients and require a controlled rejoin after recovery.

For mute, disable the local mic track and pause its server Producer. Synchronize the roster after acknowledgment and handle errors without silently re-enabling capture. For screen sharing, listen for the browser track's ended event and close the corresponding screen Producer and its downstream Consumers. Keep camera and mic independent.

## 5. Network paths and TURN verification

```mermaid
flowchart LR
    A["Alice · home Wi-Fi"] <-->|"Direct media"| SFU["Public mediasoup host"]
    B["Bob · restricted network"] <-->|"Relayed media"| TURN["coturn"]
    TURN <-->|"Relay ports"| SFU
    API["Hermes API"] -->|"Short-lived TURN credentials"| B
```

The browser runs ICE connectivity checks against the SFU. STUN helps discover address mappings. TURN relays media when selected. Keep the TURN shared secret on the server and issue expiring credentials only after access checks.

1. Establish two-way playback on a LAN, then with one device on a hotspot. Check that the SFU announces a reachable address and its media ports are accessible.
2. Configure the test browser's send and receive transports with authenticated TURN servers and relay-only ICE policy. Publish and consume to activate both transports.
3. Inspect WebRTC stats on both transports. Follow the selected candidate pair to its local candidate. Record the relay candidate type and verify remote playback. Restore the normal ICE policy afterward.
4. If joining works but audio fails, check capture permission, transport connection state, selected ICE pair, Producer pause state, Consumer resume acknowledgment and browser playback in that order.

## Primary references

- [mediasoup signaling and media setup](https://mediasoup.org/documentation/v3/communication-between-client-and-server/)
- [Worker, Router and transport API](https://mediasoup.org/documentation/v3/mediasoup/api/)
- [Browser Device and transport API](https://mediasoup.org/documentation/v3/mediasoup-client/api/)
- [coturn](https://github.com/coturn/coturn)
