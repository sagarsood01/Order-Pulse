import express, { type Application, type Request, type Response } from "express";
import cors, { type CorsOptions } from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
import { apiRouter } from "./routes/index.js";
import { errorHandler, AppError } from "./middlewares/errorHandler.js";
import { requestIdMiddleware } from "./middlewares/requestId.js";
import { requestLogger } from "./middlewares/logger.js";
import { apiRateLimiter } from "./middlewares/rateLimiter.js";

export const createApp = (): Application => {
  const app = express();

  // Configure reverse proxy trust for cloud platforms (Render, Railway, AWS ALB, Cloudflare)
  if (env.NODE_ENV === "production" || env.TRUST_PROXY) {
    const trustValue = env.TRUST_PROXY
      ? env.TRUST_PROXY === "true"
        ? true
        : Number(env.TRUST_PROXY) || env.TRUST_PROXY
      : 1;
    app.set("trust proxy", trustValue);
  }

  // Attach Request ID and Structured Logger to every request
  app.use(requestIdMiddleware);
  app.use(requestLogger);

  // Security Headers via Helmet
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:", "validator.swagger.io"],
        },
      },
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );

  // CORS configuration using environment variable
  const allowedOrigins = env.CORS_ORIGIN.split(",").map((origin) => origin.trim());
  const corsOptions: CorsOptions = {
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new AppError(`Origin ${origin} not allowed by CORS policy`, 403));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "X-Request-ID"],
    credentials: true,
  };

  // Middlewares with explicit request size limits (DoS mitigation)
  app.use(cors(corsOptions));
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  // Root welcome endpoint
  app.get("/", (_req: Request, res: Response) => {
    res.json({
      message: "E-Commerce Order Management System API",
      status: "online",
      docs: "/api/health",
    });
  });

  // Mount API router under /api with rate limiting
  app.use("/api", apiRateLimiter, apiRouter);

  // Catch-all 404 handler for unmapped routes
  app.use((req: Request, _res: Response, next) => {
    next(new AppError(`Route ${req.method} ${req.originalUrl} not found`, 404));
  });

  // Central Error Handler
  app.use(errorHandler);

  return app;
};

export const app = createApp();
