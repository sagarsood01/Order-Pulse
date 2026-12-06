import type { Request, Response, NextFunction } from "express";
import { authService } from "../services/auth.service.js";
import { sendSuccess } from "../utils/response.js";
import type { LoginInput, RegisterCustomerInput } from "../schemas/auth.schema.js";

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await authService.login(req.body as LoginInput);
    sendSuccess(res, result, 200);
  } catch (err) {
    next(err);
  }
};

export const register = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await authService.registerCustomer(req.body as RegisterCustomerInput);
    sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
};

export const logout = (
  _req: Request,
  res: Response
): void => {
  sendSuccess(res, { message: "Logged out successfully" }, 200);
};

export const getCurrentUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await authService.getCurrentUser(req.user!.id);
    sendSuccess(res, { user }, 200);
  } catch (err) {
    next(err);
  }
};
