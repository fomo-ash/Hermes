import { Router } from "express";
import { asyncHandler } from "../../common/utils/async-handler";
import * as controller from "./voice.controller";

const router = Router({ mergeParams: true });

router.get("/channels", asyncHandler(controller.listChannels));
router.post("/channels", asyncHandler(controller.createChannel));

export default router;
