import type { Response } from "express";
import type { AuthRequest } from "../../middleware/auth.middleware";
import { successResponse } from "../../common/responses/api-response";
import { createVoiceChannelSchema, listVoiceChannelsSchema } from "./voice.schema";
import * as voice from "./voice.service";

export async function listChannels(req: AuthRequest, res: Response) {
  const { params } = listVoiceChannelsSchema.parse({ params: req.params });
  const channels = await voice.listChannels(params.workspaceSlug, req.user!.id);
  return res.status(200).json(successResponse(channels));
}

export async function createChannel(req: AuthRequest, res: Response) {
  const { params, body } = createVoiceChannelSchema.parse(req);
  const channel = await voice.createChannel(params.workspaceSlug, req.user!.id, body);
  return res.status(201).json(successResponse(channel));
}
