import { z } from "zod";

export const createCustomerSchema = z.object({
  name: z.string().trim().min(2, "Customer name must be at least 2 characters"),
  email: z.string().trim().email("Please provide a valid email address"),
  phone: z
    .string()
    .trim()
    .regex(/^[+0-9\s-]{7,20}$/, "Invalid phone number format")
    .optional(),
});

export const listCustomersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().optional(),
});

export const customerIdParamSchema = z.object({
  id: z.string().uuid("Invalid customer ID format"),
});

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type ListCustomersQuery = z.infer<typeof listCustomersQuerySchema>;
