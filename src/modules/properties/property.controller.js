import { AppError } from "../../middleware/globalErrorHandler.js";
import sendResponse from "../../utils/sendResponse.js";
import { propertyService } from "./property.service.js";
import { propertyValidation } from "./property.validation.js";

const createProperty = async (req, res) => {
  if (req.user && req.user.role !== "seller") {
    throw new AppError(403, "Only guests and sellers can submit properties.");
  }
  const payload = propertyValidation.createPropertySchema.parse(req.body);
  const result = await propertyService.createPropertyIntoDB(payload, req.user?.id || null);
  sendResponse(res, {
    statusCode: 201,
    message: "Property submitted successfully.",
    data: result,
  });
};

const getAllProperties = async (req, res) => {
  const result = await propertyService.getAllPropertiesFromDB();
  sendResponse(res, { message: "Properties retrieved successfully.", data: result });
};

const getMyProperties = async (req, res) => {
  if (Object.keys(req.query).length) {
    throw new AppError(400, "Query parameters are not supported. Seller identity comes from authentication.");
  }
  const result = await propertyService.getMyPropertiesFromDB(req.user.id);
  sendResponse(res, { message: "Your properties retrieved successfully.", data: result });
};

const getSingleProperty = async (req, res) => {
  const result = await propertyService.getSinglePropertyFromDB(req.params.id, req.user);
  sendResponse(res, { message: "Property retrieved successfully.", data: result });
};

const updateProperty = async (req, res) => {
  const payload = propertyValidation.updatePropertySchema.parse(req.body);
  const result = await propertyService.updatePropertyInDB(req.params.id, payload, req.user.id);
  sendResponse(res, { message: "Property updated successfully.", data: result });
};

const deleteProperty = async (req, res) => {
  await propertyService.deletePropertyFromDB(req.params.id, req.user.id);
  sendResponse(res, { message: "Property deleted successfully.", data: null });
};

const updatePropertyStatus = async (req, res) => {
  const payload = propertyValidation.updateStatusSchema.parse(req.body);
  const result = await propertyService.updatePropertyStatusInDB(req.params.id, payload);
  sendResponse(res, { message: "Acquisition status updated successfully.", data: result });
};

const respondToOffer = async (req, res) => {
  const payload = propertyValidation.offerResponseSchema.parse(req.body);
  const result = await propertyService.respondToOfferInDB(req.params.id, payload, req.user.id);
  sendResponse(res, { message: "Offer response saved successfully.", data: result });
};

const getRecentProperties = async (req, res) => {
  const result = await propertyService.getRecentPropertiesFromDB();
  sendResponse(res, { message: "Recent purchased properties retrieved successfully.", data: result });
};

export const propertyController = {
  createProperty,
  getAllProperties,
  getMyProperties,
  getSingleProperty,
  updateProperty,
  deleteProperty,
  updatePropertyStatus,
  respondToOffer,
  getRecentProperties,
};
