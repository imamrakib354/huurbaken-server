import { z } from "zod";

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  image: z.url({ protocol: /^https$/ }).nullable().optional(),
}).strict().refine(
  (body) => body.name !== undefined || body.image !== undefined,
  { message: "Provide a name or image to update." },
);
