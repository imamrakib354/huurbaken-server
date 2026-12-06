import sendResponse from "../../utils/sendResponse.js";
import { userService } from "./user.service.js";
import { updateProfileSchema } from "./user.validation.js";

const getAllUsers = async (req, res) => {
  const result = await userService.getAllUsersFromDB();
  sendResponse(res, {
    message: "Users retrieved successfully.",
    data: result,
  });
};

const getMyProfile = async (req, res) => {
  const result = await userService.getMyProfileFromDB(req.user.id);
  sendResponse(res, { message: "Profile retrieved successfully.", data: result });
};

const updateMyProfile = async (req, res) => {
  const payload = updateProfileSchema.parse(req.body);
  const result = await userService.updateMyProfileInDB(req.user.id, payload);
  sendResponse(res, { message: "Profile updated successfully.", data: result });
};

const removeMyImage = async (req, res) => {
  const result = await userService.updateMyProfileInDB(req.user.id, { image: null });
  sendResponse(res, { message: "Profile image removed successfully.", data: result });
};

export const userController = {
  getAllUsers,
  getMyProfile,
  updateMyProfile,
  removeMyImage,
};
