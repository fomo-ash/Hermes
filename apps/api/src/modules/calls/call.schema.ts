import { z } from "zod";

export const listVoiceChannelsSchema = z.object({
  params: z.object({
    workspaceSlug: z.string().trim().min(1, "Workspace slug is required"),
  }),
});

export const createVoiceChannelSchema = z.object({
  params: z.object({
    workspaceSlug: z.string().trim().min(1, "Workspace slug is required"),
  }),
  body: z.object({
    name: z
      .string()
      .trim()
      .min(1, "Channel name is required")
      .max(64, "Channel name cannot exceed 64 characters"),
    topic: z
      .string()
      .trim()
      .max(200, "Topic cannot exceed 200 characters")
      .nullable()
      .optional(),
    position: z
      .number()
      .int("Position must be an integer")
      .min(0, "Position must be non-negative")
      .optional(),
  }),
});

export type ListVoiceChannelsInput = z.infer<typeof listVoiceChannelsSchema>;
export type CreateVoiceChannelInput = z.infer<typeof createVoiceChannelSchema>;
