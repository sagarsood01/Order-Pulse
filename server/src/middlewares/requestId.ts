import type { Request, Response, NextFunction } from "express";
import crypto from "node:crypto";

export const requestIdMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const incomingId = req.headers["x-request-id"];
  const id = (typeof incomingId === "string" ? incomingId : null) || crypto.randomUUID();
  req.id = id;
  res.setHeader("X-Request-ID", id);
  next();
};
