import { z } from "zod";

const propertySchema = z.object({
  title: z.string().trim().min(1).max(200),
  propertyType: z.enum(["apartment", "house", "residential_building"]),
  city: z.string().trim().min(1).max(120),
  postalCode: z.string().trim().min(1).max(20),
  address: z.string().trim().max(300).optional(),
  size: z.number().positive(),
  units: z.number().int().positive(),
  rentalStatus: z.enum(["fully_rented", "partially_rented", "vacant"]),
  monthlyRentalIncome: z.number().nonnegative().optional(),
  expectedSellingPrice: z.number().positive().optional(),
  imageUrl: z.url({ protocol: /^https?$/ }).max(2048).optional(),
  description: z.string().trim().min(1).max(10000),
  ownerName: z.string().trim().min(1).max(150),
  email: z.email().max(254),
  phone: z.string().trim().max(40).optional(),
  privacyAcknowledged: z.literal(true),
}).strict();

const hasFields = (body) => Object.values(body).some((value) => value !== undefined);

const updatePropertySchema = propertySchema.partial().refine(hasFields, {
  message: "Provide at least one property field.",
});

const updateStatusSchema = z.object({
  status: z.enum([
    "pending",
    "under_review",
    "contacted",
    "offer_made",
    "purchased",
    "rejected",
  ]).optional(),
  offerPrice: z.number().positive().nullable().optional(),
  purchasePrice: z.number().positive().nullable().optional(),
  purchasedAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)).nullable().optional(),
  publishOnHomepage: z.boolean().optional(),
}).strict().refine(hasFields, {
  message: "Provide at least one acquisition field.",
});

const offerVersion = z.number().int().nonnegative();

const offerResponseSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("accept"),
    offerVersion,
  }).strict(),
  z.object({
    action: z.literal("reject"),
    offerVersion,
  }).strict(),
  z.object({
    action: z.literal("counter"),
    offerVersion,
    counterOfferPrice: z.number().positive(),
  }).strict(),
]);

export const propertyValidation = {
  createPropertySchema: propertySchema,
  updatePropertySchema,
  updateStatusSchema,
  offerResponseSchema,
};
