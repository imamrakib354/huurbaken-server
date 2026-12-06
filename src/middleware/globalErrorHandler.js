import { ZodError } from "zod";
import sendResponse from "../utils/sendResponse.js";

export class AppError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
  }
}

const globalErrorHandler = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof ZodError) {
    return sendResponse(res, {
      statusCode: 400,
      success: false,
      message: error.issues
        .map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
        .join("; "),
    });
  }

  const status = error.statusCode || error.status;
  const statusCode =
    Number.isInteger(status) && status >= 400 && status <= 599
      ? status
      : 500;

  let message = "Request could not be completed.";
  if (statusCode === 500) {
    message = "Internal server error.";
  } else if (error instanceof AppError) {
    message = error.message;
  } else if (statusCode === 400) {
    message = "Invalid request.";
  }

  return sendResponse(res, {
    statusCode,
    success: false,
    message,
  });
};

export default globalErrorHandler;
