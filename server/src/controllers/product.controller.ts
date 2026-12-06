import type { Request, Response, NextFunction } from "express";
import { productService } from "../services/product.service.js";
import { sendSuccess, sendPaginated } from "../utils/response.js";
import type {
  CreateProductInput,
  UpdateProductInput,
  ListProductsQuery,
} from "../schemas/product.schema.js";

export const createProduct = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const product = await productService.createProduct(req.body as CreateProductInput);
    sendSuccess(res, product, 201);
  } catch (err) {
    next(err);
  }
};

export const listProducts = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const query = req.query as unknown as ListProductsQuery;
    const { products, pagination } = await productService.listProducts(query);
    sendPaginated(res, products, pagination, 200);
  } catch (err) {
    next(err);
  }
};

export const getProduct = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const product = await productService.getProductById(req.params.id);
    sendSuccess(res, product, 200);
  } catch (err) {
    next(err);
  }
};

export const updateProduct = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const updated = await productService.updateProduct(
      req.params.id,
      req.body as UpdateProductInput
    );
    sendSuccess(res, updated, 200);
  } catch (err) {
    next(err);
  }
};

export const deactivateProduct = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const deactivated = await productService.deactivateProduct(req.params.id);
    sendSuccess(res, deactivated, 200);
  } catch (err) {
    next(err);
  }
};
