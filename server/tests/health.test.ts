import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";

describe("OMS Server API Foundations", () => {
  it("GET / should return root welcome payload", async () => {
    const res = await request(app).get("/");
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("message");
    expect(res.body.status).toBe("online");
  });

  it("GET /api/health should return 200 with service health info", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.service).toBe("ecommerce-oms-api");
    expect(res.body).toHaveProperty("timestamp");
    expect(res.body).toHaveProperty("uptimeSeconds");
    expect(res.body).toHaveProperty("database");
    expect(res.body.database).toHaveProperty("status");
  });

  it("GET /api/nonexistent should return 404 with structured error response", async () => {
    const res = await request(app).get("/api/nonexistent");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toHaveProperty("message");
    expect(res.body.error.code).toBe("APP_ERROR");
  });
});
