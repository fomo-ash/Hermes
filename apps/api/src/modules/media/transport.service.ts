import type { types as mediasoupTypes } from "mediasoup";
import { getWebRtcTransportOptions } from "./media.config";
import type {
  TransportAppData,
  TransportDirection,
  TransportParams,
} from "./media.types";

// Manages per-participant WebRtcTransports (one send, one recv).
// Keeps raw mediasoup instances on the server and enforces ownership before use.
export class TransportService {
  private readonly transports = new Map<
    string,
    mediasoupTypes.WebRtcTransport<TransportAppData>
  >();

  async createTransport(input: {
    router: mediasoupTypes.Router;
    direction: TransportDirection;
    participantId: string;
    userId: string;
    channelId: string;
  }): Promise<{
    transport: mediasoupTypes.WebRtcTransport<TransportAppData>;
    params: TransportParams;
  }> {
    // Stamp server-derived ownership so clients can't spoof another user's transport
    const appData: TransportAppData = {
      direction: input.direction,
      participantId: input.participantId,
      userId: input.userId,
      channelId: input.channelId,
    };

    const transport =
      await input.router.createWebRtcTransport<TransportAppData>({
        ...getWebRtcTransportOptions(),
        appData,
      });

    // When the channel's Router closes, mediasoup closes its transports automatically
    transport.on("routerclose", () => {
      this.transports.delete(transport.id);
    });

    this.transports.set(transport.id, transport);

    // Only plain JSON params go over Socket.IO, never the transport instance itself
    const params: TransportParams = {
      transportId: transport.id,
      iceParameters: transport.iceParameters,
      iceCandidates: transport.iceCandidates,
      dtlsParameters: transport.dtlsParameters,
      ...(transport.sctpParameters
        ? { sctpParameters: transport.sctpParameters }
        : {}),
    };

    return { transport, params };
  }

  // Guards connect/produce/consume so a user can't touch someone else's transport
  // or send media on a recv transport
  getOwnedTransport(input: {
    transportId: string;
    channelId: string;
    participantId: string;
    expectedDirection?: TransportDirection;
  }): mediasoupTypes.WebRtcTransport<TransportAppData> {
    const transport = this.transports.get(input.transportId);
    if (!transport || transport.closed) {
      throw new Error("TRANSPORT_NOT_FOUND");
    }

    const { channelId, participantId, direction } = transport.appData;
    // Return not-found for foreign transports so we don't leak whether an ID exists
    if (channelId !== input.channelId || participantId !== input.participantId) {
      throw new Error("TRANSPORT_NOT_FOUND");
    }
    if (input.expectedDirection && direction !== input.expectedDirection) {
      throw new Error("TRANSPORT_DIRECTION_MISMATCH");
    }

    return transport;
  }

  // Finishes the client-server DTLS handshake; called lazily on first produce/consume
  async connectTransport(input: {
    transportId: string;
    channelId: string;
    participantId: string;
    dtlsParameters: mediasoupTypes.DtlsParameters;
  }): Promise<void> {
    const transport = this.getOwnedTransport({
      transportId: input.transportId,
      channelId: input.channelId,
      participantId: input.participantId,
    });
    await transport.connect({ dtlsParameters: input.dtlsParameters });
  }

  closeTransport(transportId: string): void {
    const transport = this.transports.get(transportId);
    this.transports.delete(transportId);
    if (transport && !transport.closed) {
      transport.close();
    }
  }

  closeParticipantTransports(channelId: string, participantId: string): void {
    for (const [id, transport] of this.transports) {
      if (
        transport.appData.channelId === channelId &&
        transport.appData.participantId === participantId
      ) {
        this.closeTransport(id);
      }
    }
  }
}

export const transportService = new TransportService();
