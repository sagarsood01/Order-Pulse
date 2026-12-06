import { Router } from "express";
import { Role } from "@prisma/client";
import {
  createOrder,
  listOrders,
  getOrder,
  updateOrderStatus,
  recordPayment,
} from "../controllers/order.controller.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { validateRequest } from "../middlewares/validate.js";
import {
  createOrderSchema,
  listOrdersQuerySchema,
  orderIdParamSchema,
  updateOrderStatusSchema,
  recordPaymentSchema,
} from "../schemas/order.schema.js";

export const orderRouter = Router();

orderRouter.use(authenticate);

orderRouter.post(
  "/",
  validateRequest({ body: createOrderSchema }),
  createOrder
);

orderRouter.get(
  "/",
  validateRequest({ query: listOrdersQuerySchema }),
  listOrders
);

orderRouter.get(
  "/:id",
  validateRequest({ params: orderIdParamSchema }),
  getOrder
);

orderRouter.patch(
  "/:id/status",
  validateRequest({
    params: orderIdParamSchema,
    body: updateOrderStatusSchema,
  }),
  updateOrderStatus
);

orderRouter.post(
  "/:id/payments",
  authorize(Role.ADMIN, Role.MANAGER, Role.STAFF),
  validateRequest({
    params: orderIdParamSchema,
    body: recordPaymentSchema,
  }),
  recordPayment
);
