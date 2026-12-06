import type { Request, Response, NextFunction } from "express";
import { metricsService } from "../services/metrics.service.js";
import { sendSuccess } from "../utils/response.js";
import type { MetricsQuery } from "../schemas/metrics.schema.js";

export const getDashboardMetrics = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const query = req.query as unknown as MetricsQuery;
    const data = await metricsService.getDashboardMetrics(query);
    sendSuccess(res, data, 200);
  } catch (err) {
    next(err);
  }
};
