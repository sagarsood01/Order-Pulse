import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const docsRouter = Router();

const swaggerPath = path.resolve(__dirname, "../docs/swagger.json");
let swaggerDocument = {};

try {
  const swaggerRaw = fs.readFileSync(swaggerPath, "utf-8");
  swaggerDocument = JSON.parse(swaggerRaw);
} catch (err) {
  console.error("Could not load swagger.json:", err);
}

// Serve raw OpenAPI JSON specification
docsRouter.get("/swagger.json", (_req, res) => {
  res.json(swaggerDocument);
});

// Serve interactive Swagger UI
docsRouter.use(
  "/",
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  swaggerUi.serve as any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  swaggerUi.setup(swaggerDocument) as any
);
