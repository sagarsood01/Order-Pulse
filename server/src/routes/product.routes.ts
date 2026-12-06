import { Router } from "express";
import { Role } from "@prisma/client";
import {
  createProduct,
  listProducts,
  getProduct,
  updateProduct,
  deactivateProduct,
} from "../controllers/product.controller.js";
import { authenticate, authorize } from "../middlewares/auth.js";
import { validateRequest } from "../middlewares/validate.js";
import {
  createProductSchema,
  updateProductSchema,
  listProductsQuerySchema,
  productIdParamSchema,
} from "../schemas/product.schema.js";

export const productRouter = Router();

// Publicly readable or accessible for storefronts
productRouter.get(
  "/",
  validateRequest({ query: listProductsQuerySchema }),
  listProducts
);

productRouter.get(
  "/:id",
  validateRequest({ params: productIdParamSchema }),
  getProduct
);

// Management restricted to Operations Staff and Admin
productRouter.post(
  "/",
  authenticate,
  authorize(Role.ADMIN, Role.MANAGER, Role.STAFF),
  validateRequest({ body: createProductSchema }),
  createProduct
);

productRouter.patch(
  "/:id",
  authenticate,
  authorize(Role.ADMIN, Role.MANAGER, Role.STAFF),
  validateRequest({
    params: productIdParamSchema,
    body: updateProductSchema,
  }),
  updateProduct
);

productRouter.patch(
  "/:id/deactivate",
  authenticate,
  authorize(Role.ADMIN, Role.MANAGER, Role.STAFF),
  validateRequest({ params: productIdParamSchema }),
  deactivateProduct
);
