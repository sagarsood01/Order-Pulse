import type { Request, Response } from "express";
import { prisma } from "../db/prisma.js";
import { env } from "../config/env.js";

export const getHealth = async (_req: Request, res: Response): Promise<void> => {
  let dbStatus: "connected" | "disconnected" = "disconnected";

  try {
    // Attempt a light ping to PostgreSQL with a 2-second timeout
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Database check timeout")), 2000)
      ),
    ]);
    dbStatus = "connected";
  } catch {
    dbStatus = "disconnected";
  }

  const isHealthy = dbStatus === "connected";
  const httpStatus = isHealthy ? 200 : 503;

  res.status(httpStatus).json({
    status: isHealthy ? "ok" : "degraded",
    service: "ecommerce-oms-api",
    version: "0.1.0",
    environment: env.NODE_ENV,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      status: dbStatus,
      provider: "postgresql",
    },
  });
};
