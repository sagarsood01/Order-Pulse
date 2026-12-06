import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { Role } from "@prisma/client";
import { signToken } from "../src/utils/jwt.js";

describe("Security & Quality Verification Suite", () => {
  let adminToken: string;
  let customerAToken: string;
  let customerBToken: string;

  let customerAId: string;
  let customerBId: string;

  let testProduct1: { id: string; price: number; stockQuantity: number };

  beforeAll(async () => {
    // 1. Fetch or create Customer A and Customer B
    const userA = await prisma.user.upsert({
      where: { email: "aarav.sharma@example.com" },
      update: {},
      create: {
        name: "Customer A",
        email: "aarav.sharma@example.com",
        passwordHash: "$2a$12$K8yXF9wE2eZc0Xl2p0o4ueYf4P7aP8r3d9l2h5k1j7m9n2b4v6c8e",
        role: Role.CUSTOMER,
      },
    });

    const userB = await prisma.user.upsert({
      where: { email: "pooja.patel@example.com" },
      update: {},
      create: {
        name: "Customer B",
        email: "pooja.patel@example.com",
        passwordHash: "$2a$12$K8yXF9wE2eZc0Xl2p0o4ueYf4P7aP8r3d9l2h5k1j7m9n2b4v6c8e",
        role: Role.CUSTOMER,
      },
    });

    const custA = await prisma.customer.upsert({
      where: { email: "aarav.sharma@example.com" },
      update: { userId: userA.id },
      create: {
        name: "Customer A",
        email: "aarav.sharma@example.com",
        phone: "+91 99999 00001",
        userId: userA.id,
      },
    });
    customerAId = custA.id;

    const custB = await prisma.customer.upsert({
      where: { email: "pooja.patel@example.com" },
      update: { userId: userB.id },
      create: {
        name: "Customer B",
        email: "pooja.patel@example.com",
        phone: "+91 99999 00002",
        userId: userB.id,
      },
    });
    customerBId = custB.id;

    // 2. Fetch admin user
    const adminUser = await prisma.user.findUnique({
      where: { email: "admin@oms.local" },
    });

    adminToken = signToken({
      id: adminUser?.id || "admin-id",
      email: "admin@oms.local",
      name: "Admin User",
      role: Role.ADMIN,
      customerId: null,
    });

    customerAToken = signToken({
      id: userA.id,
      email: custA.email,
      name: custA.name,
      role: Role.CUSTOMER,
      customerId: customerAId,
    });

    customerBToken = signToken({
      id: userB.id,
      email: custB.email,
      name: custB.name,
      role: Role.CUSTOMER,
      customerId: customerBId,
    });

    // 3. Create a designated test product
    const prod = await prisma.product.upsert({
      where: { sku: "SEC-TEST-PROD-01" },
      update: { price: 1000.0, stockQuantity: 20, isActive: true },
      create: {
        name: "Security Test Product",
        sku: "SEC-TEST-PROD-01",
        price: 1000.0,
        stockQuantity: 20,
        isActive: true,
      },
    });
    testProduct1 = {
      id: prod.id,
      price: Number(prod.price),
      stockQuantity: prod.stockQuantity,
    };
  });

  describe("1. Role-Based Access Control (RBAC)", () => {
    it("should prevent CUSTOMER role from creating arbitrary customer records via POST /api/customers", async () => {
      const res = await request(app)
        .post("/api/customers")
        .set("Authorization", `Bearer ${customerAToken}`)
        .send({
          name: "Rogue Customer",
          email: "rogue@example.com",
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("FORBIDDEN");
    });

    it("should prevent CUSTOMER role from browsing the customer directory via GET /api/customers", async () => {
      const res = await request(app)
        .get("/api/customers")
        .set("Authorization", `Bearer ${customerAToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it("should prevent CUSTOMER role from manually recording payments on orders", async () => {
      // Create a test order for Customer A
      const order = await prisma.order.create({
        data: {
          orderNumber: `SEC-ORD-${Date.now()}-1`,
          customerId: customerAId,
          subtotal: 1000,
          tax: 180,
          shippingFee: 150,
          totalAmount: 1330,
          status: "PENDING",
        },
      });

      const res = await request(app)
        .post(`/api/orders/${order.id}/payments`)
        .set("Authorization", `Bearer ${customerAToken}`)
        .send({
          amount: 1330,
          method: "CREDIT_CARD",
          status: "COMPLETED",
          transactionReference: "FAKEREEF-999",
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("FORBIDDEN");
    });
  });

  describe("2. IDOR / Horizontal Privilege Escalation Protection", () => {
    it("should reject Customer B attempting to access Customer A's order details", async () => {
      const orderA = await prisma.order.create({
        data: {
          orderNumber: `SEC-ORD-${Date.now()}-A`,
          customerId: customerAId,
          subtotal: 1000,
          tax: 180,
          shippingFee: 150,
          totalAmount: 1330,
          status: "PENDING",
        },
      });

      const res = await request(app)
        .get(`/api/orders/${orderA.id}`)
        .set("Authorization", `Bearer ${customerBToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("FORBIDDEN");
    });

    it("should reject Customer B attempting to cancel Customer A's order", async () => {
      const orderA = await prisma.order.create({
        data: {
          orderNumber: `SEC-ORD-${Date.now()}-A2`,
          customerId: customerAId,
          subtotal: 1000,
          tax: 180,
          shippingFee: 150,
          totalAmount: 1330,
          status: "PENDING",
        },
      });

      const res = await request(app)
        .patch(`/api/orders/${orderA.id}/status`)
        .set("Authorization", `Bearer ${customerBToken}`)
        .send({
          status: "CANCELLED",
          note: "Unauthorized attempt by B",
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it("should reject Customer B attempting to view Customer A's customer profile", async () => {
      const res = await request(app)
        .get(`/api/customers/${customerAId}`)
        .set("Authorization", `Bearer ${customerBToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  describe("3. Financial & Quantity Integrity", () => {
    it("should reject order with negative or zero quantities", async () => {
      const res = await request(app)
        .post("/api/orders")
        .set("Authorization", `Bearer ${customerAToken}`)
        .send({
          items: [{ productId: testProduct1.id, quantity: -5 }],
          shippingAddress: "123 Security Blvd, New Delhi",
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("should ignore tampered client prices and use authoritative DB product price", async () => {
      const res = await request(app)
        .post("/api/orders")
        .set("Authorization", `Bearer ${customerAToken}`)
        .send({
          items: [
            {
              productId: testProduct1.id,
              quantity: 2,
              price: 1.0, // Tampered client price (DB price is 1000)
              unitPrice: 1.0,
            },
          ],
          shippingAddress: "123 Security Blvd, New Delhi",
        });

      expect(res.status).toBe(201);
      const order = res.body.data;
      // 2 * 1000 = 2000 subtotal, tax = 360, shipping = 150 (< 5000), total = 2510
      expect(Number(order.subtotal)).toBe(2000);
      expect(Number(order.tax)).toBe(360);
      expect(Number(order.shippingFee)).toBe(150);
      expect(Number(order.totalAmount)).toBe(2510);
    });

    it("should reject recorded payment exceeding remaining order balance", async () => {
      const order = await prisma.order.create({
        data: {
          orderNumber: `SEC-ORD-${Date.now()}-BAL`,
          customerId: customerAId,
          subtotal: 1000,
          tax: 180,
          shippingFee: 150,
          totalAmount: 1330,
          status: "PENDING",
        },
      });

      const res = await request(app)
        .post(`/api/orders/${order.id}/payments`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          amount: 50000, // Exceeds 1330 total
          method: "CREDIT_CARD",
          status: "COMPLETED",
          transactionReference: "TXN-EXCESS-123",
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("EXCESS_PAYMENT_AMOUNT");
    });
  });

  describe("4. State Machine & Repeated Cancellation Protection", () => {
    it("should prevent repeated cancellation and double stock restoration", async () => {
      // 1. Create product with 10 units
      const prod = await prisma.product.create({
        data: {
          name: "Cancel Guard Product",
          sku: `SKU-CANCEL-${Date.now()}`,
          price: 500,
          stockQuantity: 10,
          isActive: true,
        },
      });

      // 2. Place order for 3 units (stock drops from 10 -> 7)
      const orderRes = await request(app)
        .post("/api/orders")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          customerId: customerAId,
          items: [{ productId: prod.id, quantity: 3 }],
          shippingAddress: "Cancel test address",
        });
      expect(orderRes.status).toBe(201);
      const orderId = orderRes.body.data.id;

      const prodMid = await prisma.product.findUnique({ where: { id: prod.id } });
      expect(prodMid?.stockQuantity).toBe(7);

      // 3. First cancellation: succeeds and restores stock (7 -> 10)
      const cancel1 = await request(app)
        .patch(`/api/orders/${orderId}/status`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "CANCELLED" });
      expect(cancel1.status).toBe(200);

      const prodPost1 = await prisma.product.findUnique({ where: { id: prod.id } });
      expect(prodPost1?.stockQuantity).toBe(10);

      // 4. Second cancellation attempt: must fail with 400 INVALID_STATUS_TRANSITION
      const cancel2 = await request(app)
        .patch(`/api/orders/${orderId}/status`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "CANCELLED" });
      expect(cancel2.status).toBe(400);
      expect(cancel2.body.error.code).toBe("INVALID_STATUS_TRANSITION");

      // 5. Stock must NOT be incremented again (must stay at 10)
      const prodPost2 = await prisma.product.findUnique({ where: { id: prod.id } });
      expect(prodPost2?.stockQuantity).toBe(10);
    });

    it("should reject payment applied to a cancelled order", async () => {
      const order = await prisma.order.create({
        data: {
          orderNumber: `SEC-ORD-${Date.now()}-CANC`,
          customerId: customerAId,
          subtotal: 500,
          tax: 90,
          shippingFee: 150,
          totalAmount: 740,
          status: "CANCELLED",
        },
      });

      const res = await request(app)
        .post(`/api/orders/${order.id}/payments`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          amount: 740,
          method: "CREDIT_CARD",
          status: "COMPLETED",
          transactionReference: "TXN-CANC-99",
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("ORDER_CANCELLED");
    });
  });

  describe("5. Security Headers & Request Size Limits", () => {
    it("should include standard security headers from Helmet", async () => {
      const res = await request(app).get("/api/health");

      expect(res.headers["x-content-type-options"]).toBe("nosniff");
      expect(res.headers["x-frame-options"]).toBeDefined();
    });

    it("should reject oversized request payloads (> 1mb)", async () => {
      const hugeString = "a".repeat(1.2 * 1024 * 1024); // 1.2 MB
      const res = await request(app)
        .post("/api/auth/login")
        .set("Content-Type", "application/json")
        .send(JSON.stringify({ email: "admin@oms.local", data: hugeString }));

      expect(res.status).toBe(413); // Payload Too Large
    });
  });

  describe("6. Authentication Timing Attack Resilience", () => {
    it("should return identical generic error messages for non-existent email and wrong password", async () => {
      const resWrongPass = await request(app)
        .post("/api/auth/login")
        .send({ email: "admin@oms.local", password: "WrongPassword999" });

      const resNonExistent = await request(app)
        .post("/api/auth/login")
        .send({ email: "nonexistent_user_999124@example.com", password: "WrongPassword999" });

      expect(resWrongPass.status).toBe(401);
      expect(resNonExistent.status).toBe(401);
      expect(resWrongPass.body.error.message).toBe("Invalid email or password");
      expect(resNonExistent.body.error.message).toBe("Invalid email or password");
      expect(resWrongPass.body.error.code).toBe("INVALID_CREDENTIALS");
      expect(resNonExistent.body.error.code).toBe("INVALID_CREDENTIALS");
    });
  });
});
