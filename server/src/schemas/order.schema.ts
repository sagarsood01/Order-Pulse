import { z } from "zod";
import { OrderStatus, PaymentMethod, PaymentStatus } from "@prisma/client";

export const orderItemInputSchema = z.object({
  productId: z.string().uuid("Invalid product ID format"),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
});

export const createOrderSchema = z.object({
  customerId: z.string().uuid("Invalid customer ID format").optional(),
  items: z.array(orderItemInputSchema).min(1, "Order must contain at least one item"),
  shippingAddress: z
    .string()
    .trim()
    .min(5, "Shipping address must be at least 5 characters"),
  currency: z.string().trim().default("INR"),
});

export const updateOrderStatusSchema = z.object({
  status: z.nativeEnum(OrderStatus),
  note: z.string().trim().optional(),
});

export const recordPaymentSchema = z.object({
  amount: z.coerce.number().positive("Payment amount must be greater than 0"),
  method: z.nativeEnum(PaymentMethod),
  status: z.nativeEnum(PaymentStatus).default(PaymentStatus.PENDING),
  transactionReference: z.string().trim().optional(),
});

export const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: z.nativeEnum(OrderStatus).optional(),
  customerId: z.string().uuid().optional(),
  startDate: z.string().datetime({ offset: true }).optional(),
  endDate: z.string().datetime({ offset: true }).optional(),
  search: z.string().trim().optional(),
});

export const orderIdParamSchema = z.object({
  id: z.string().uuid("Invalid order ID format"),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
