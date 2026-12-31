# Hermes voice channels — follow the audio packet

Imagine Alice and Bob joining General Voice from two different homes. The channel name lives in Postgres. The first join creates a live media room. The diagrams show the proposed Hermes architecture using example IP addresses.

## 1. From Alice's microphone to Bob's headphones

```mermaid
flowchart TB
    subgraph A["Alice's Wi-Fi network"]
        Laptop["Laptop · 192.168.1.10<br/>Microphone track"]
        Phone["Phone · 192.168.1.11"]
        RA["Home router A · NAT<br/>LAN 192.168.1.1<br/>WAN 203.0.113.10"]
        Laptop -->|"WebRTC audio"| RA
        Phone -.-|"Also on Wi-Fi"| RA
    end
    subgraph Host["Hermes media host · 198.51.100.20"]
        subgraph Worker["mediasoup Worker process"]
            Send["Alice's server-side send transport"]
            P["Producer · Alice's mic"]
            R["Router · General Voice"]
            C["Consumer · Bob's subscription"]
            Recv["Bob's server-side receive transport"]
            Send --> P --> R --> C --> Recv
        end
    end
    subgraph B["Bob's Wi-Fi network"]
        RB["Home router B · NAT<br/>WAN 203.0.113.25<br/>LAN 192.168.1.1"]
        Bob["Laptop · 192.168.1.10<br/>Remote audio playback"]
        RB --> Bob
    end
    RA -->|"Internet · encrypted media"| Send
    Recv -->|"Internet · encrypted media"| RB
```

Both laptops can use 192.168.1.10 because each lives on a different private network. In this example Alice's router might translate 192.168.1.10:51000 to 203.0.113.10:62000. It remembers the mapping so replies reach Alice's laptop. This is network address translation (NAT). An ISP can also perform another layer of NAT.

The physical router translates network addresses. The mediasoup Router is the Selective Forwarding Unit (SFU) for one occupied channel in our design. It forwards published tracks to subscribers. When Charlie joins, he gets his own Consumer for Alice's existing Producer. Bob speaking creates a separate Producer for his microphone.

## 2. How browsers reach the SFU

```mermaid
flowchart LR
    A["Alice's browser"] <-->|"Direct WebRTC path"| S["mediasoup SFU"]
    B["Bob's browser"] <-->|"WebRTC via relay"| T["coturn · TURN relay"]
    T <-->|"Relayed packets"| S
    A -.->|"Discover address mapping"| ST["STUN service"]
    B -.->|"Discover address mapping"| ST
```

These are two possible selected paths. A STUN lookup helps discover an address. A TURN relay actually carries packets when its path is selected. One coturn deployment can provide both services.

| Term | What it does | Who handles it |
| --- | --- | --- |
| ICE | Gathers candidate addresses, checks connectivity and selects a working pair. | The browser runs full ICE. mediasoup's WebRTC transport runs ICE Lite and responds to connectivity checks. |
| STUN | Helps discover the public address mapping and provides the messages used for ICE connectivity checks. | The browser implements the client. A STUN server can provide address discovery. |
| TURN | Allocates a relay address and forwards traffic when the relay path is used. | The browser implements the client. Hermes operates an authenticated TURN server. |
| coturn | Open-source server software implementing STUN and TURN. | Deploy it separately and configure its public address, listener ports, relay range, and authentication. |

For a browser calling a publicly reachable SFU, a separate STUN discovery server is often optional. The browser can initiate connectivity checks to the advertised SFU address from behind NAT. TURN is valuable for restrictive networks. A direct connection in this diagram means browser to SFU, even though both users are in the same call.

## 3. Where Hermes code fits

```mermaid
flowchart TB
    subgraph Client["Browser"]
        D["mediasoup-client Device"]
        TX["Send transport"]
        RX["Receive transport"]
        D --> TX
        D --> RX
    end
    API["Express and Socket.IO"]
    subgraph W["mediasoup Worker"]
        R1["Router · General Voice"]
        R2["Router · Study Lounge"]
    end
    Client <-->|"Signaling and authorization"| API
    API -->|"Manage"| R1
    API -->|"Manage"| R2
    TX -->|"Publish mic"| R1
    R1 -->|"Receive other speakers"| RX
```

The physical device is the laptop. The browser's mediasoup-client Device loads the Router's RTP capabilities and creates client transports. Hermes exchanges setup parameters over authenticated Socket.IO. WebRTC carries the audio to and from the Worker.

1. Start the Worker when the API boots. Create or reuse a Router after checking channel access.
2. Return Router capabilities and authorized participant state. Issue time-limited TURN credentials from the backend.
3. Load the browser Device. Pass ICE server URLs and credentials to both client transports. Configure the SFU's reachable address and media ports on the server.
4. Publish the microphone and subscribe to remote tracks. The browser and mediasoup handle connectivity checks and secure transport setup.
5. On leave, release participant resources. Close the empty room's Router while keeping the channel definition in Postgres.

## 4. Verify the path

Test two browsers on different networks. On the client under test, set iceTransportPolicy to relay on both client transports and configure a valid TURN server. Publish and receive audio. Use browser WebRTC stats to follow selectedCandidatePairId to the candidate pair, then localCandidateId to the local candidate. Confirm candidateType is relay for each active transport. Restore the normal policy after testing. Hearing audio across two networks alone does not establish which path ICE selected.

## Further reading

- [MDN WebRTC protocols](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Protocols)
- [mediasoup Worker, Router and WebRtcTransport](https://mediasoup.org/documentation/v3/mediasoup/api/)
- [mediasoup-client Device and transport options](https://mediasoup.org/documentation/v3/mediasoup-client/api/)
- [mediasoup signaling walkthrough](https://mediasoup.org/documentation/v3/communication-between-client-and-server/)
- [coturn server](https://github.com/coturn/coturn)
