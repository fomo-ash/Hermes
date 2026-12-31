import type { types as mediasoupTypes } from "mediasoup";
import { env } from "../../config/env";

// Fail fast if port range is inverted
if (env.MEDIASOUP_RTC_MIN_PORT >= env.MEDIASOUP_RTC_MAX_PORT) {
  throw new Error(
    "MEDIASOUP_RTC_MIN_PORT must be lower than MEDIASOUP_RTC_MAX_PORT",
  );
}

// Browsers cannot connect to 0.0.0.0; remote clients need the real reachable IP
if (env.MEDIASOUP_LISTEN_IP === "0.0.0.0" && !env.MEDIASOUP_ANNOUNCED_ADDRESS) {
  console.warn(
    "[media.config] MEDIASOUP_LISTEN_IP=0.0.0.0 without MEDIASOUP_ANNOUNCED_ADDRESS; remote ICE may fail.",
  );
}

// Passed to mediasoup.createWorker() — controls C++ worker logs and media ports
export const workerSettings: mediasoupTypes.WorkerSettings = {
  logLevel: env.MEDIASOUP_LOG_LEVEL,
  logTags: ["info", "ice", "dtls", "rtp", "srtp", "rtcp"],
  rtcMinPort: env.MEDIASOUP_RTC_MIN_PORT, // open this UDP/TCP range in Docker/firewall
  rtcMaxPort: env.MEDIASOUP_RTC_MAX_PORT,
};

// Passed to worker.createRouter() — Opus for voice; VP8/H264 reserved for teammate's video work
export const routerMediaCodecs: mediasoupTypes.RouterRtpCodecCapability[] = [
  { kind: "audio", mimeType: "audio/opus", clockRate: 48000, channels: 2 },
  {
    kind: "video",
    mimeType: "video/VP8",
    clockRate: 90000,
    parameters: { "x-google-start-bitrate": 1000 },
  },
  {
    kind: "video",
    mimeType: "video/H264",
    clockRate: 90000,
    parameters: {
      "packetization-mode": 1,
      "profile-level-id": "42e01f",
      "level-asymmetry-allowed": 1,
      "x-google-start-bitrate": 1000,
    },
  },
];

// Passed to router.createWebRtcTransport() — defines where browsers send/receive media
export function getWebRtcTransportOptions(): mediasoupTypes.WebRtcTransportOptions {
  const listenInfoBase = {
    ip: env.MEDIASOUP_LISTEN_IP, // local interface to bind (127.0.0.1 dev, 0.0.0.0 Docker/cloud)
    ...(env.MEDIASOUP_ANNOUNCED_ADDRESS
      ? { announcedAddress: env.MEDIASOUP_ANNOUNCED_ADDRESS } // public/LAN IP advertised in ICE
      : {}),
  };

  return {
    listenInfos: [
      { protocol: "udp", ...listenInfoBase },
      { protocol: "tcp", ...listenInfoBase },
    ],
    enableUdp: true,
    enableTcp: true,
    preferUdp: true, // avoid TCP head-of-line blocking for live audio
    initialAvailableOutgoingBitrate: 1_000_000, // 1 Mbps initial estimate before adaptation
  };
}
