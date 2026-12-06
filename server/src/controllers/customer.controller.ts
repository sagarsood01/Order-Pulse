import type { Request, Response, NextFunction } from "express";
import { customerService } from "../services/customer.service.js";
import { sendSuccess, sendPaginated } from "../utils/response.js";
import type {
  CreateCustomerInput,
  ListCustomersQuery,
} from "../schemas/customer.schema.js";

export const createCustomer = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const customer = await customerService.createCustomer(
      req.body as CreateCustomerInput
    );
    sendSuccess(res, customer, 201);
  } catch (err) {
    next(err);
  }
};

export const listCustomers = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const query = req.query as unknown as ListCustomersQuery;
    const { customers, pagination } = await customerService.listCustomers(
      query,
      req.user!
    );
    sendPaginated(res, customers, pagination, 200);
  } catch (err) {
    next(err);
  }
};

export const getCustomer = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const customer = await customerService.getCustomerById(
      req.params.id,
      req.user!
    );
    sendSuccess(res, customer, 200);
  } catch (err) {
    next(err);
  }
};
