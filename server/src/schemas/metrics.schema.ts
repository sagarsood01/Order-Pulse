import { z } from "zod";

export const metricsQuerySchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export type MetricsQuery = z.infer<typeof metricsQuerySchema>;
