import type { Request, Response, NextFunction } from "express";
import { Role } from "@prisma/client";
import { verifyToken } from "../utils/jwt.js";
import { AppError } from "./errorHandler.js";
import type { AuthenticatedUser } from "../types/express.js";

export const authenticate = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    next(new AppError("Authentication required. Please provide a valid Bearer token", 401, "UNAUTHORIZED"));
    return;
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = verifyToken<AuthenticatedUser>(token);
    req.user = decoded;
    next();
  } catch {
    next(new AppError("Invalid or expired authentication token", 401, "INVALID_TOKEN"));
  }
};

export const authorize = (...allowedRoles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError("Authentication required", 401, "UNAUTHORIZED"));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          `Access forbidden. Requires one of roles: [${allowedRoles.join(", ")}]`,
          403,
          "FORBIDDEN"
        )
      );
      return;
    }

    next();
  };
};
