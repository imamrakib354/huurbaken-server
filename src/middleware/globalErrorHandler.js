import sendResponse from "../utils/sendResponse.js";

const globalErrorHandler = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const statusCode =
    Number.isInteger(error.status) && error.status >= 400 && error.status <= 599
      ? error.status
      : 500;

  return sendResponse(res, {
    statusCode,
    success: false,
    message:
      statusCode === 500
        ? "Internal server error."
        : statusCode === 400
          ? "Invalid request."
          : "Request could not be completed.",
  });
};

export default globalErrorHandler;
