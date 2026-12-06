import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import auth, { optionalAuth } from "../../middleware/auth.js";
import { AppError } from "../../middleware/globalErrorHandler.js";
import { propertyController } from "./property.controller.js";

const router = Router();

// Basic guest spam protection: five submissions per IP every fifteen minutes.
const submissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => Boolean(req.user),
  handler: (req, res, next) => next(new AppError(429, "Too many submissions. Please try again later.")),
});

router.post("/", optionalAuth(), submissionLimiter, propertyController.createProperty);
router.get("/", auth("admin"), propertyController.getAllProperties);
router.get("/me", auth("seller"), propertyController.getMyProperties);
router.get("/recent", propertyController.getRecentProperties);
router.get("/:id", auth("seller", "admin"), propertyController.getSingleProperty);
router.patch("/:id/status", auth("admin"), propertyController.updatePropertyStatus);
router.patch("/:id/offer-response", auth("seller"), propertyController.respondToOffer);
router.patch("/:id", auth("seller"), propertyController.updateProperty);
router.delete("/:id", auth("seller"), propertyController.deleteProperty);

export const propertyRoute = router;
