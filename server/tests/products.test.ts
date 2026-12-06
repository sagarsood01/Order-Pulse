import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";

describe("Products API", () => {
  let adminToken: string;
  let customerToken: string;

  beforeAll(async () => {
    // Login as Admin
    const adminLogin = await request(app).post("/api/auth/login").send({
      email: "admin@oms.local",
      password: "Admin@12345",
    });
    adminToken = adminLogin.body.data.token;

    // Login as Customer
    const customerLogin = await request(app).post("/api/auth/login").send({
      email: "aarav.sharma@example.com",
      password: "Admin@12345",
    });
    customerToken = customerLogin.body.data.token;
  });

  it("GET /api/products should list seeded products with pagination", async () => {
    const res = await request(app).get("/api/products?page=1&limit=5");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.pagination).toMatchObject({
      page: 1,
      limit: 5,
    });
  });

  it("POST /api/products by ADMIN should create a new product", async () => {
    const testSku = `TEST-PROD-${Date.now()}`;
    const res = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Test Mechanical Numpad",
        sku: testSku,
        description: "Standalone numeric keypad with linear switches",
        price: 1499.0,
        stockQuantity: 50,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.sku).toBe(testSku);
    expect(Number(res.body.data.price)).toBe(1499.0);
    expect(res.body.data.stockQuantity).toBe(50);
  });

  it("POST /api/products with duplicate SKU should fail with 409 Conflict", async () => {
    const res = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Duplicate Keyboard",
        sku: "PROD-TECH-001", // Already seeded SKU
        price: 4999.0,
        stockQuantity: 10,
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it("POST /api/products with negative price should fail validation with 400", async () => {
    const res = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Invalid Product",
        sku: `INVALID-${Date.now()}`,
        price: -100,
        stockQuantity: 10,
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("POST /api/products by CUSTOMER role should be forbidden with 403", async () => {
    const res = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        name: "Unauthorized Product",
        sku: `UNAUTH-${Date.now()}`,
        price: 999.0,
        stockQuantity: 5,
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it("PATCH /api/products/:id/deactivate should mark product as inactive", async () => {
    // First get an existing product
    const listRes = await request(app).get("/api/products?limit=1");
    const productId = listRes.body.data[0].id;

    const res = await request(app)
      .patch(`/api/products/${productId}/deactivate`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.isActive).toBe(false);
  });
});
