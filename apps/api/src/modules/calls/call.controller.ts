import type { Response } from "express";
import type { AuthRequest } from "../../middleware/auth.middleware";
import { successResponse } from "../../common/responses/api-response";
import { createVoiceChannelSchema, listVoiceChannelsSchema } from "./call.schema";
import * as calls from "./call.service";

export async function listChannels(req: AuthRequest, res: Response) {
  const { params } = listVoiceChannelsSchema.parse({ params: req.params });
  const channels = await calls.listChannels(params.workspaceSlug, req.user!.id);
  return res.status(200).json(successResponse(channels));
}

export async function createChannel(req: AuthRequest, res: Response) {
  const { params, body } = createVoiceChannelSchema.parse(req);
  const channel = await calls.createChannel(params.workspaceSlug, req.user!.id, body);
  return res.status(201).json(successResponse(channel));
}
