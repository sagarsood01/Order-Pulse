import type { Request, Response, NextFunction } from "express";
import { orderService } from "../services/order.service.js";
import { sendSuccess, sendPaginated } from "../utils/response.js";
import type {
  CreateOrderInput,
  UpdateOrderStatusInput,
  RecordPaymentInput,
  ListOrdersQuery,
} from "../schemas/order.schema.js";

export const createOrder = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const order = await orderService.createOrder(
      req.body as CreateOrderInput,
      req.user!
    );
    sendSuccess(res, order, 201);
  } catch (err) {
    next(err);
  }
};

export const listOrders = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const query = req.query as unknown as ListOrdersQuery;
    const { orders, pagination } = await orderService.listOrders(
      query,
      req.user!
    );
    sendPaginated(res, orders, pagination, 200);
  } catch (err) {
    next(err);
  }
};

export const getOrder = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const order = await orderService.getOrderById(req.params.id, req.user!);
    sendSuccess(res, order, 200);
  } catch (err) {
    next(err);
  }
};

export const updateOrderStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const updated = await orderService.updateOrderStatus(
      req.params.id,
      req.body as UpdateOrderStatusInput,
      req.user!
    );
    sendSuccess(res, updated, 200);
  } catch (err) {
    next(err);
  }
};

export const recordPayment = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const payment = await orderService.recordPayment(
      req.params.id,
      req.body as RecordPaymentInput,
      req.user!
    );
    sendSuccess(res, payment, 201);
  } catch (err) {
    next(err);
  }
};
