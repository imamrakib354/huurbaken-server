const sendResponse = (res, { statusCode = 200, success = true, message, data }) => {
  const response = { success, message };

  if (data !== undefined) {
    response.data = data;
  }

  return res.status(statusCode).json(response);
};

export default sendResponse;
