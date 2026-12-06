import { Router } from "express";
import { Role } from "@prisma/client";
import { getDashboardMetrics } from "../controllers/metrics.controller.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { validateRequest } from "../middlewares/validate.js";
import { metricsQuerySchema } from "../schemas/metrics.schema.js";

export const metricsRouter = Router();

metricsRouter.use(authenticate);
metricsRouter.use(authorize(Role.ADMIN, Role.MANAGER, Role.STAFF));

metricsRouter.get(
  "/dashboard",
  validateRequest({ query: metricsQuerySchema }),
  getDashboardMetrics
);
