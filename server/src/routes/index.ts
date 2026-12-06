import { Router } from "express";
import { healthRouter } from "./health.routes.js";
import { authRouter } from "./auth.routes.js";
import { productRouter } from "./product.routes.js";
import { customerRouter } from "./customer.routes.js";
import { orderRouter } from "./order.routes.js";
import { metricsRouter } from "./metrics.routes.js";
import { docsRouter } from "./docs.routes.js";

export const apiRouter = Router();

// Root API information endpoint
apiRouter.get("/", (_req, res) => {
  res.json({
    name: "E-Commerce OMS API",
    version: "1.0.0",
    description: "Production Order Management System API Gateway",
    documentation: "/api/docs",
    health: "/api/health",
  });
});

// Mounted Sub-routers
apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/products", productRouter);
apiRouter.use("/customers", customerRouter);
apiRouter.use("/orders", orderRouter);
apiRouter.use("/metrics", metricsRouter);
apiRouter.use("/docs", docsRouter);
