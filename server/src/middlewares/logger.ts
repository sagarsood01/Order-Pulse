import type { Request, Response, NextFunction } from "express";
import { env } from "../config/env.js";

export const requestLogger = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // In test mode, omit request logging to keep test runner output clean
  if (env.NODE_ENV === "test") {
    next();
    return;
  }

  const startTime = Date.now();

  res.on("finish", () => {
    const durationMs = Date.now() - startTime;
    const statusCode = res.statusCode;
    const requestId = req.id || "unknown";
    const method = req.method;
    const path = req.originalUrl || req.url;
    const ip = req.ip || req.socket.remoteAddress || "unknown";

    if (env.NODE_ENV === "production") {
      // Structured JSON logging for cloud log aggregators (CloudWatch, Datadog, Render, Loki)
      const logEntry = {
        timestamp: new Date().toISOString(),
        level: statusCode >= 500 ? "error" : statusCode >= 400 ? "warn" : "info",
        requestId,
        method,
        path,
        statusCode,
        durationMs,
        ip,
        userAgent: req.headers["user-agent"] || undefined,
      };
      console.log(JSON.stringify(logEntry));
    } else {
      // Developer-friendly console format for local development
      const statusColor =
        statusCode >= 500
          ? "\x1b[31m" // red
          : statusCode >= 400
          ? "\x1b[33m" // yellow
          : "\x1b[32m"; // green
      const reset = "\x1b[0m";

      console.log(
        `[${new Date().toISOString().slice(11, 19)}] ${method} ${path} ${statusColor}${statusCode}${reset} - ${durationMs}ms (${requestId.slice(0, 8)})`
      );
    }
  });

  next();
};
