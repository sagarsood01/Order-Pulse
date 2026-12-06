import { app } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./db/prisma.js";

const server = app.listen(env.PORT, () => {
  console.log(`===============================================`);
  console.log(`🚀 OMS Server running in [${env.NODE_ENV}] mode`);
  console.log(`📡 URL: http://localhost:${env.PORT}`);
  console.log(`🩺 Health Check: http://localhost:${env.PORT}/api/health`);
  console.log(`🌐 Allowed CORS: ${env.CORS_ORIGIN}`);
  console.log(`===============================================`);
});

const gracefulShutdown = async (signal: string) => {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  server.close(async () => {
    try {
      await prisma.$disconnect();
      console.log("Prisma disconnected.");
    } catch (err) {
      console.error("Error disconnecting Prisma:", err);
    }
    console.log("Server shutdown complete.");
    process.exit(0);
  });

  // Force shutdown after 10s timeout
  setTimeout(() => {
    console.error("Forced shutdown due to timeout.");
    process.exit(1);
  }, 10000);
};

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
