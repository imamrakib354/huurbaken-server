import express from "express";
import cors from "cors";
import globalErrorHandler from "./middleware/globalErrorHandler.js";
import sendResponse from "./utils/sendResponse.js";
import { propertyRoute } from "./modules/properties/property.route.js";
import { userRoute } from "./modules/users/user.route.js";
import { initDB } from "./db/db.js";

const app = express();

app.use(cors());
app.use(express.json());

if (process.env.VERCEL) {
  app.use(async (req, res, next) => {
    await initDB();
    next();
  });
}

app.get("/", (req, res) => {
  return sendResponse(res, {
    message: "Huurbaken server is running.",
  });
});

app.use("/api/v1/properties", propertyRoute);
app.use("/api/v1/users", userRoute);

app.use((req, res) => {
  return sendResponse(res, {
    statusCode: 404,
    success: false,
    message: "Route not found.",
  });
});

app.use(globalErrorHandler);

export default app;
