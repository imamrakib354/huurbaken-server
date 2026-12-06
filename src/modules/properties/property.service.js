import { ObjectId } from "mongodb";
import { properties, users } from "../../db/db.js";
import { AppError } from "../../middleware/globalErrorHandler.js";

const propertyId = (id) => {
  if (typeof id !== "string" || !ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid property ID.");
  }
  return new ObjectId(id);
};

const findProperty = async (id) => {
  const property = await properties.findOne({ _id: propertyId(id) });
  if (!property) {
    throw new AppError(404, "Property not found.");
  }
  return property;
};

// Older documents may not have negotiation fields yet.
const withOfferFields = (property) => ({
  ...property,
  offerResponse: property.offerResponse ??
    (property.status === "offer_made" && property.offerPrice > 0 ? "pending" : null),
  counterOfferPrice: property.counterOfferPrice ?? null,
  offerVersion: property.offerVersion ?? 0,
  offerRespondedAt: property.offerRespondedAt ?? null,
});

const ownedPendingProperty = async (id, sellerId) => {
  const property = await findProperty(id);
  if (property.sellerId !== sellerId) {
    throw new AppError(403, "You do not own this property.");
  }
  if (property.status !== "pending") {
    throw new AppError(409, "Only pending properties can be edited or deleted.");
  }
  return property;
};

const createPropertyIntoDB = async (payload, sellerId) => {
  const now = new Date();
  const property = {
    ...payload,
    sellerId,
    status: "pending",
    offerPrice: null,
    offerResponse: null,
    counterOfferPrice: null,
    offerVersion: 0,
    offerRespondedAt: null,
    purchasePrice: null,
    purchasedAt: null,
    publishOnHomepage: false,
    createdAt: now,
    updatedAt: now,
  };
  const result = await properties.insertOne(property);
  return { ...property, _id: result.insertedId };
};

const getAllPropertiesFromDB = async () => {
  const result = await properties.find({}).sort({ createdAt: -1 }).toArray();
  const sellerIds = [...new Set(result.map((property) => property.sellerId).filter(Boolean))];
  const sellers = sellerIds.length
    ? await users.find(
      { _id: { $in: sellerIds.map((id) => ObjectId.isValid(id) ? new ObjectId(id) : id) } },
      { projection: { _id: 1, name: 1, email: 1, role: 1 } },
    ).toArray()
    : [];
  const sellerMap = new Map(sellers.map((seller) => [seller._id.toString(), seller]));
  return result.map((property) => ({
    ...withOfferFields(property),
    seller: sellerMap.get(property.sellerId) || null,
  }));
};

const getMyPropertiesFromDB = async (sellerId) => {
  const result = await properties.find({ sellerId }).sort({ createdAt: -1 }).toArray();
  return result.map(withOfferFields);
};

const getSinglePropertyFromDB = async (id, user) => {
  const property = await findProperty(id);
  if (user.role !== "admin" && property.sellerId !== user.id) {
    throw new AppError(403, "You do not own this property.");
  }
  return withOfferFields(property);
};

const updatePropertyInDB = async (id, payload, sellerId) => {
  const property = await ownedPendingProperty(id, sellerId);
  const result = await properties.findOneAndUpdate(
    { _id: property._id, sellerId, status: "pending" },
    { $set: { ...payload, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!result) {
    throw new AppError(409, "Property changed. Only pending properties can be edited.");
  }
  return withOfferFields(result);
};

const deletePropertyFromDB = async (id, sellerId) => {
  const property = await ownedPendingProperty(id, sellerId);
  const result = await properties.deleteOne({
    _id: property._id,
    sellerId,
    status: "pending",
  });
  if (!result.deletedCount) {
    throw new AppError(409, "Property changed. Only pending properties can be deleted.");
  }
};

const updatePropertyStatusInDB = async (id, payload) => {
  const property = await findProperty(id);
  const next = {
    status: property.status,
    offerPrice: property.offerPrice,
    purchasePrice: property.purchasePrice,
    purchasedAt: property.purchasedAt,
    publishOnHomepage: property.publishOnHomepage,
    ...payload,
  };

  if (next.status === "offer_made" && !(next.offerPrice > 0)) {
    throw new AppError(400, "A positive offerPrice is required for offer_made.");
  }
  if (next.status === "offer_made" &&
      (payload.status === "offer_made" || payload.offerPrice !== undefined)) {
    next.offerVersion = (property.offerVersion ?? 0) + 1;
    next.offerResponse = "pending";
    next.counterOfferPrice = null;
    next.offerRespondedAt = null;
  }
  if (next.status === "purchased") {
    if (!(next.purchasePrice > 0)) {
      throw new AppError(400, "A positive purchasePrice is required for purchased.");
    }
    next.purchasedAt = next.purchasedAt || new Date();
  } else {
    if (payload.publishOnHomepage === true) {
      throw new AppError(400, "Only purchased properties can be published on the homepage.");
    }
    if (payload.purchasedAt) {
      throw new AppError(400, "purchasedAt is only allowed for purchased properties.");
    }
    next.publishOnHomepage = false;
    next.purchasedAt = null;
  }

  const result = await properties.findOneAndUpdate(
    {
      _id: property._id,
      status: property.status,
      updatedAt: property.updatedAt ?? null,
      offerVersion: property.offerVersion ?? null,
      offerResponse: property.offerResponse ?? null,
    },
    { $set: { ...next, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!result) {
    throw new AppError(409, "Property changed. Refresh and try again.");
  }
  return withOfferFields(result);
};

const respondToOfferInDB = async (id, payload, sellerId) => {
  const property = await findProperty(id);
  if (property.sellerId !== sellerId) {
    throw new AppError(403, "You do not own this property.");
  }
  if (property.status !== "offer_made" || !(property.offerPrice > 0)) {
    throw new AppError(409, "There is no active offer for this property.");
  }

  const now = new Date();
  const responses = { accept: "accepted", reject: "rejected", counter: "countered" };
  const result = await properties.findOneAndUpdate(
    {
      _id: property._id,
      sellerId,
      status: "offer_made",
      offerPrice: property.offerPrice,
      offerResponse: { $in: ["pending", null] },
      $expr: { $eq: [{ $ifNull: ["$offerVersion", 0] }, payload.offerVersion] },
    },
    {
      $set: {
        offerResponse: responses[payload.action],
        counterOfferPrice: payload.action === "counter" ? payload.counterOfferPrice : null,
        offerVersion: payload.offerVersion,
        offerRespondedAt: now,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );
  if (!result) {
    throw new AppError(409, "The offer changed or was already answered. Refresh and try again.");
  }
  return withOfferFields(result);
};

const getRecentPropertiesFromDB = async () => {
  return properties.find(
    { status: "purchased", publishOnHomepage: true },
    {
      projection: {
        _id: 1,
        title: 1,
        propertyType: 1,
        city: 1,
        size: 1,
        units: 1,
        rentalStatus: 1,
        imageUrl: 1,
        purchasePrice: 1,
        purchasedAt: 1,
      },
    },
  ).sort({ purchasedAt: -1 }).limit(6).toArray();
};

export const propertyService = {
  createPropertyIntoDB,
  getAllPropertiesFromDB,
  getMyPropertiesFromDB,
  getSinglePropertyFromDB,
  updatePropertyInDB,
  deletePropertyFromDB,
  updatePropertyStatusInDB,
  respondToOfferInDB,
  getRecentPropertiesFromDB,
};
