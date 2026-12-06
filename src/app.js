import express from "express";
import cors from "cors";
import globalErrorHandler from "./middleware/globalErrorHandler.js";
import sendResponse from "./utils/sendResponse.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  return sendResponse(res, {
    message: "Huurbaken server is running.",
  });
});

// Feature routers will be mounted here as modules are implemented.

app.use((req, res) => {
  return sendResponse(res, {
    statusCode: 404,
    success: false,
    message: "Route not found.",
  });
});

app.use(globalErrorHandler);

export default app;
