import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";

describe("Dashboard Metrics API", () => {
  let adminToken: string;
  let customerToken: string;

  beforeAll(async () => {
    // Admin login
    const adminLogin = await request(app).post("/api/auth/login").send({
      email: "admin@oms.local",
      password: "Admin@12345",
    });
    adminToken = adminLogin.body.data.token;

    // Customer login
    const customerLogin = await request(app).post("/api/auth/login").send({
      email: "aarav.sharma@example.com",
      password: "Admin@12345",
    });
    customerToken = customerLogin.body.data.token;
  });

  it("GET /api/metrics/dashboard without token should fail with 401", async () => {
    const res = await request(app).get("/api/metrics/dashboard");
    expect(res.status).toBe(401);
  });

  it("GET /api/metrics/dashboard by CUSTOMER should be forbidden with 403", async () => {
    const res = await request(app)
      .get("/api/metrics/dashboard")
      .set("Authorization", `Bearer ${customerToken}`);

    expect(res.status).toBe(403);
  });

  it("GET /api/metrics/dashboard by ADMIN should return database metrics and definitions", async () => {
    const res = await request(app)
      .get("/api/metrics/dashboard")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const { metrics, definitions, recentOrders } = res.body.data;

    // Metrics values calculated directly from database
    expect(typeof metrics.totalOrders).toBe("number");
    expect(metrics.totalOrders).toBeGreaterThanOrEqual(1);
    expect(typeof metrics.qualifyingRevenue).toBe("number");
    expect(metrics.qualifyingRevenue).toBeGreaterThan(0);
    expect(typeof metrics.pendingOrders).toBe("number");
    expect(typeof metrics.cancelledOrders).toBe("number");

    // Metric definitions documented
    expect(definitions).toHaveProperty("totalOrders");
    expect(definitions).toHaveProperty("qualifyingRevenue");

    // Recent orders list
    expect(Array.isArray(recentOrders)).toBe(true);
    expect(recentOrders.length).toBeGreaterThan(0);
  });

  it("GET /api/metrics/dashboard with date filters should execute successfully", async () => {
    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const res = await request(app)
      .get(
        `/api/metrics/dashboard?startDate=${oneWeekAgo.toISOString()}&endDate=${now.toISOString()}`
      )
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.data.metrics.totalOrders).toBe("number");
  });
});
