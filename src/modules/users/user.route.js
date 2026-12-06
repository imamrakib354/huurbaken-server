import { Router } from "express";
import auth from "../../middleware/auth.js";
import { userController } from "./user.controller.js";

const router = Router();

router.get("/", auth("admin"), userController.getAllUsers);
router.get("/me", auth("seller", "admin"), userController.getMyProfile);
router.patch("/me", auth("seller", "admin"), userController.updateMyProfile);
router.delete("/me/image", auth("seller", "admin"), userController.removeMyImage);

export const userRoute = router;
