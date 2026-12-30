import type { Server } from "socket.io";

export function initializeVoice(io: Server) {
  io.on("connection", (socket) => {
    // The shared socketMiddleware authenticates the connection before this runs.
    // Voice handlers must check channel access separately for each operation.
    if (!socket.data.userId) return;
  });
}
