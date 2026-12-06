import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";

describe("Customers API", () => {
  let adminToken: string;
  let customerToken: string;
  let customerId: string;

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
    customerId = customerLogin.body.data.user.customerId;
  });

  it("POST /api/customers should create a new customer record", async () => {
    const testEmail = `cust-${Date.now()}@example.com`;
    const res = await request(app)
      .post("/api/customers")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Test Customer",
        email: testEmail,
        phone: "+91-9123456789",
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe(testEmail);
  });

  it("GET /api/customers should allow ADMIN to browse directory", async () => {
    const res = await request(app)
      .get("/api/customers?page=1&limit=10")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.pagination).toBeDefined();
  });

  it("GET /api/customers by CUSTOMER role should be forbidden with 403", async () => {
    const res = await request(app)
      .get("/api/customers")
      .set("Authorization", `Bearer ${customerToken}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it("GET /api/customers/:id should allow customer to view their own profile", async () => {
    const res = await request(app)
      .get(`/api/customers/${customerId}`)
      .set("Authorization", `Bearer ${customerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(customerId);
  });
});
