import { Router } from "express";
import { Role } from "@prisma/client";
import {
  createCustomer,
  listCustomers,
  getCustomer,
} from "../controllers/customer.controller.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { validateRequest } from "../middlewares/validate.js";
import {
  createCustomerSchema,
  listCustomersQuerySchema,
  customerIdParamSchema,
} from "../schemas/customer.schema.js";

export const customerRouter = Router();

customerRouter.use(authenticate);

customerRouter.post(
  "/",
  authorize(Role.ADMIN, Role.MANAGER, Role.STAFF),
  validateRequest({ body: createCustomerSchema }),
  createCustomer
);

customerRouter.get(
  "/",
  authorize(Role.ADMIN, Role.MANAGER, Role.STAFF),
  validateRequest({ query: listCustomersQuerySchema }),
  listCustomers
);

customerRouter.get(
  "/:id",
  validateRequest({ params: customerIdParamSchema }),
  getCustomer
);
