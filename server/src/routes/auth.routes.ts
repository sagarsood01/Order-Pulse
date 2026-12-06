import { Router, type RequestHandler } from "express";
import { login, register, logout, getCurrentUser } from "../controllers/auth.controller.js";
import { authenticate } from "../middlewares/auth.js";
import { authRateLimiter } from "../middlewares/rateLimiter.js";
import { validateRequest } from "../middlewares/validate.js";
import { loginSchema, registerCustomerSchema } from "../schemas/auth.schema.js";

export const authRouter = Router();

authRouter.post(
  "/login",
  authRateLimiter as unknown as RequestHandler,
  validateRequest({ body: loginSchema }),
  login
);

authRouter.post(
  "/register",
  authRateLimiter as unknown as RequestHandler,
  validateRequest({ body: registerCustomerSchema }),
  register
);

authRouter.post("/logout", logout);

authRouter.get("/me", authenticate, getCurrentUser);
