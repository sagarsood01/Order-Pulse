import type { Request, Response, NextFunction, ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { env } from "../config/env.js";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly code?: string;

  constructor(message: string, statusCode = 500, code = "APP_ERROR", isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

export const errorHandler: ErrorRequestHandler = (
  err: Error | AppError | ZodError | Prisma.PrismaClientKnownRequestError,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
): void => {
  const requestId = req.id;

  // Handle Zod Validation Errors
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Validation failed for request parameters",
        details: err.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
      requestId,
    });
    return;
  }

  // Handle Prisma Known Database Errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(", ") : "field";
      res.status(409).json({
        success: false,
        error: {
          code: "CONFLICT_ERROR",
          message: `A record with this ${target} already exists`,
        },
        requestId,
      });
      return;
    }

    if (err.code === "P2025") {
      res.status(404).json({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "The requested record was not found",
        },
        requestId,
      });
      return;
    }
  }

  // Handle known Operational Application Errors
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code || "APP_ERROR",
        message: err.message,
      },
      requestId,
    });
    return;
  }

  // Handle Body-parser / HTTP library status codes (e.g. 413 Payload Too Large, 400 Bad Syntax)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyErr = err as any;
  const httpStatus = anyErr.status || anyErr.statusCode;
  if (httpStatus && typeof httpStatus === "number" && httpStatus >= 400 && httpStatus < 500) {
    res.status(httpStatus).json({
      success: false,
      error: {
        code: anyErr.type === "entity.too.large" ? "PAYLOAD_TOO_LARGE" : "BAD_REQUEST",
        message: anyErr.message || "Request parsing failed",
      },
      requestId,
    });
    return;
  }

  // Handle unexpected internal server errors
  console.error(`[${requestId || "no-req-id"}] Unhandled Error:`, err);
  const isDev = env.NODE_ENV === "development";

  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: isDev ? err.message : "An unexpected server error occurred",
      ...(isDev && err.stack ? { stack: err.stack } : {}),
    },
    requestId,
  });
};
