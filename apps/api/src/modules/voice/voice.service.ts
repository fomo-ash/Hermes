import { Prisma, Role } from "@prisma/client";
import { AppError } from "../../common/errors/app-error";
import { getWorkspaceWithMembership } from "../workspace/workspace.service";
import * as repository from "./voice.repository";
import type { CreateVoiceChannelInput } from "./voice.schema";

export async function listChannels(slug: string, userId: string) {
  const { workspace } = await getWorkspaceWithMembership(slug, userId);
  return repository.listChannels(workspace.id);
}

export async function createChannel(
  slug: string,
  userId: string,
  body: CreateVoiceChannelInput["body"],
) {
  const { workspace, membership } = await getWorkspaceWithMembership(slug, userId);
  if (membership.role !== Role.OWNER && membership.role !== Role.ADMIN) {
    throw new AppError(403, "FORBIDDEN");
  }

  try {
    return await repository.createChannel(workspace.id, body);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, "VOICE_CHANNEL_ALREADY_EXISTS");
    }
    throw error;
  }
}
