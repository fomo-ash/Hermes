import prisma from "../../lib/prisma";
import type { CreateVoiceChannelInput } from "./voice.schema";

export function listChannels(workspaceId: string) {
  return prisma.voiceChannel.findMany({
    where: { workspaceId },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });
}

export async function createChannel(
  workspaceId: string,
  { name, topic, position }: CreateVoiceChannelInput["body"],
) {
  if (position === undefined) {
    const last = await prisma.voiceChannel.aggregate({
      where: { workspaceId },
      _max: { position: true },
    });
    position = (last._max.position ?? -1) + 1;
  }
  return prisma.voiceChannel.create({
    data: { workspaceId, name, topic, position },
  });
}
