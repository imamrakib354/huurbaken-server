import { ObjectId } from "mongodb";
import { users } from "../../db/db.js";
import { AppError } from "../../middleware/globalErrorHandler.js";

const profileFields = {
  _id: 1,
  name: 1,
  email: 1,
  image: 1,
  role: 1,
  createdAt: 1,
  updatedAt: 1,
};

const getAllUsersFromDB = async () => {
  return users.aggregate([
    { $sort: { createdAt: -1 } },
    {
      $lookup: {
        from: "properties",
        let: { userId: { $toString: "$_id" } },
        pipeline: [
          // Better Auth IDs and sellerId can be ObjectIds or strings.
          { $match: { $expr: { $eq: [{ $toString: "$sellerId" }, "$$userId"] } } },
          {
            $group: {
              _id: null,
              totalProperties: { $sum: 1 },
              pendingProperties: {
                $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
              },
              purchasedProperties: {
                $sum: { $cond: [{ $eq: ["$status", "purchased"] }, 1, 0] },
              },
            },
          },
        ],
        as: "propertyStats",
      },
    },
    {
      $project: {
        _id: 1,
        name: 1,
        email: 1,
        image: { $ifNull: ["$image", null] },
        role: 1,
        createdAt: 1,
        totalProperties: {
          $ifNull: [{ $arrayElemAt: ["$propertyStats.totalProperties", 0] }, 0],
        },
        pendingProperties: {
          $ifNull: [{ $arrayElemAt: ["$propertyStats.pendingProperties", 0] }, 0],
        },
        purchasedProperties: {
          $ifNull: [{ $arrayElemAt: ["$propertyStats.purchasedProperties", 0] }, 0],
        },
      },
    },
  ]).toArray();
};

const getMyProfileFromDB = async (id) => {
  const user = await users.findOne(
    { _id: ObjectId.isValid(id) ? new ObjectId(id) : id },
    { projection: profileFields },
  );
  if (!user) {
    throw new AppError(404, "User not found.");
  }
  return { ...user, image: user.image ?? null };
};

const updateMyProfileInDB = async (id, payload) => {
  const user = await users.findOneAndUpdate(
    { _id: ObjectId.isValid(id) ? new ObjectId(id) : id },
    { $set: { ...payload, updatedAt: new Date() } },
    { returnDocument: "after", projection: profileFields },
  );
  if (!user) {
    throw new AppError(404, "User not found.");
  }
  return { ...user, image: user.image ?? null };
};

export const userService = {
  getAllUsersFromDB,
  getMyProfileFromDB,
  updateMyProfileInDB,
};
