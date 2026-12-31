import type { types as mediasoupTypes } from "mediasoup";

export type MediaKind = "audio" | "video";
export type TrackSource = "microphone" | "camera" | "screen";
export type TransportDirection = "send" | "recv";

export interface TransportAppData extends mediasoupTypes.AppData {
  direction: TransportDirection;
  participantId: string;
  userId: string;
  channelId: string;
}

export interface ProducerAppData extends mediasoupTypes.AppData {
  source: TrackSource;
  participantId: string;
  userId: string;
  channelId: string;
}

export interface ConsumerAppData extends mediasoupTypes.AppData {
  source: TrackSource;
  producerId: string;
  participantId: string;
  userId: string;
  channelId: string;
}

export interface ProducerSummary {
  participantId: string;
  producerId: string;
  kind: MediaKind;
  source: TrackSource;
  paused: boolean;
}

export interface PublicParticipant {
  participantId: string;
  userId: string;
  name: string;
  imageUrl: string | null;
  audioMuted: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
}

export interface ParticipantSnapshot extends PublicParticipant {
  tracks: Array<Omit<ProducerSummary, "participantId">>;
}

export interface JoinChannelResponse {
  channelId: string;
  participantId: string;
  routerRtpCapabilities: mediasoupTypes.RtpCapabilities;
  participants: ParticipantSnapshot[];
  existingProducers: ProducerSummary[];
}

export interface TransportParams {
  transportId: string;
  iceParameters: mediasoupTypes.IceParameters;
  iceCandidates: mediasoupTypes.IceCandidate[];
  dtlsParameters: mediasoupTypes.DtlsParameters;
  sctpParameters?: mediasoupTypes.SctpParameters;
}

export type VoiceErrorCode =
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

export type Ack<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: VoiceErrorCode; message: string } };
