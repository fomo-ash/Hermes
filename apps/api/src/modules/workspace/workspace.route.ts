// Mounts authenticated workspace APIs, including chat media upload routes.

import { Router } from "express";

import { asyncHandler } from "../../common/utils/async-handler";
import { validate } from "../../middleware/validate.middleware";
import { authMiddelware } from "../../middleware/auth.middleware";
import * as workspaceController from "./workspace.controller";
import {
  createWorkspaceSchema,
  joinWorkspaceSchema,
  updateWorkspaceSchema,
  slugParamSchema,
} from "./workspace.schema";
import membersRouter from "../members/members.route";
import voiceRouter from "../voice/voice.routes";
import conversationRouter from "../chat/conversation/conversation.routes";
import groupRouter from "../chat/group/group.routes";
import mediaRouter from "../chat/media/media.routes";

const router = Router();


router.use(authMiddelware);
router.use("/:workspaceSlug/voice", voiceRouter);

// ── Create a new workspace ────────────────────────────────────────────────────
// POST /api/v1/workspaces
router.post(
  "/",
  validate(createWorkspaceSchema),
  asyncHandler(workspaceController.createWorkspace),
);

// ── List all workspaces the authenticated user belongs to ─────────────────────
// GET /api/v1/workspaces
router.get("/", asyncHandler(workspaceController.getMyWorkspaces));

// ── Join a workspace via invite code ──────────────────────────────────────────
// POST /api/v1/workspaces/join
// NOTE: must be registered BEFORE /:slug to avoid "join" being treated as a slug
router.post(
  "/join",
  validate(joinWorkspaceSchema),
  asyncHandler(workspaceController.joinWorkspace),
);

// ── Get a single workspace by slug (membership verified) ─────────────────────
// GET /api/v1/workspaces/:slug
router.get(
  "/:slug",
  validate(slugParamSchema),
  asyncHandler(workspaceController.getWorkspace),
);

// ── Workspace Members Module ─────────────────────────────────────────────────
// Routes under /api/v1/workspaces/:workspaceSlug/members
router.use(
  "/:workspaceSlug/members",

  membersRouter,
);

// ── Workspace Chat Conversations Module ──────────────────────────────────────
// Routes under /api/v1/workspaces/:workspaceSlug/chat/conversations
router.use(
  "/:workspaceSlug/chat/conversations",
  conversationRouter,
);
router.use("/:workspaceSlug/chat/groups", groupRouter);
router.use("/:workspaceSlug/chat/media", mediaRouter);

// ── Update workspace name / iconUrl (OWNER / ADMIN only) ─────────────────────
// PATCH /api/v1/workspaces/:slug
router.patch(
  "/:slug",
  validate(updateWorkspaceSchema),
  asyncHandler(workspaceController.updateWorkspace),
);

// ── Regenerate invite code (OWNER / ADMIN only) ───────────────────────────────
// POST /api/v1/workspaces/:slug/invite/regenerate
router.post(
  "/:slug/invite/regenerate",
  validate(slugParamSchema),
  asyncHandler(workspaceController.regenerateInviteCode),
);

export default router;
