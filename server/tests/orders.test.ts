import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";

describe("Orders & Inventory Lifecycle API", () => {
  let adminToken: string;
  let customerToken: string;
  let testCustomer: { id: string; name: string };
  let product1: { id: string; price: number; stockQuantity: number };
  let product2: { id: string; price: number; stockQuantity: number };

  beforeAll(async () => {
    // 1. Login as Admin
    const adminLogin = await request(app).post("/api/auth/login").send({
      email: "admin@oms.local",
      password: "Admin@12345",
    });
    adminToken = adminLogin.body.data.token;

    // 2. Login as Customer
    const customerLogin = await request(app).post("/api/auth/login").send({
      email: "aarav.sharma@example.com",
      password: "Admin@12345",
    });
    customerToken = customerLogin.body.data.token;

    // 3. Fetch test customer
    const customerRecord = await prisma.customer.findFirstOrThrow({
      where: { email: "aarav.sharma@example.com" },
    });
    testCustomer = { id: customerRecord.id, name: customerRecord.name };

    // 4. Create fresh dedicated test products for predictable stock numbers
    const p1 = await prisma.product.create({
      data: {
        name: "Stock Test Item A",
        sku: `STOCK-TEST-A-${Date.now()}`,
        price: 1000.0,
        stockQuantity: 10,
        isActive: true,
      },
    });
    product1 = {
      id: p1.id,
      price: Number(p1.price),
      stockQuantity: p1.stockQuantity,
    };

    const p2 = await prisma.product.create({
      data: {
        name: "Stock Test Item B",
        sku: `STOCK-TEST-B-${Date.now()}`,
        price: 2000.0,
        stockQuantity: 5,
        isActive: true,
      },
    });
    product2 = {
      id: p2.id,
      price: Number(p2.price),
      stockQuantity: p2.stockQuantity,
    };
  });

  it("POST /api/orders should calculate server-side totals and atomically decrement inventory", async () => {
    const res = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        customerId: testCustomer.id,
        items: [
          { productId: product1.id, quantity: 2 }, // 2 * 1000 = 2000
          { productId: product2.id, quantity: 1 }, // 1 * 2000 = 2000
        ],
        shippingAddress: "123 Test Street, Mumbai 400001",
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);

    const order = res.body.data;
    expect(order.orderNumber).toMatch(/^ORD-/);
    expect(order.status).toBe("PENDING");

    // Server-calculated totals verification
    // subtotal = 4000.00
    // tax (18%) = 720.00
    // shippingFee = 150.00 (subtotal < 5000)
    // totalAmount = 4870.00
    expect(Number(order.subtotal)).toBe(4000.0);
    expect(Number(order.tax)).toBe(720.0);
    expect(Number(order.shippingFee)).toBe(150.0);
    expect(Number(order.totalAmount)).toBe(4870.0);
    expect(order.items.length).toBe(2);

    // Verify stock was decremented in database
    const updatedP1 = await prisma.product.findUniqueOrThrow({
      where: { id: product1.id },
    });
    const updatedP2 = await prisma.product.findUniqueOrThrow({
      where: { id: product2.id },
    });
    expect(updatedP1.stockQuantity).toBe(8); // 10 - 2
    expect(updatedP2.stockQuantity).toBe(4); // 5 - 1
  });

  it("POST /api/orders should fail with 400 if requested quantity exceeds available stock", async () => {
    // Current stock of product2 is 4; attempt to buy 10
    const res = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        customerId: testCustomer.id,
        items: [{ productId: product2.id, quantity: 10 }],
        shippingAddress: "123 Test Street, Mumbai 400001",
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INSUFFICIENT_STOCK");

    // Ensure stock remained unchanged
    const p2After = await prisma.product.findUniqueOrThrow({
      where: { id: product2.id },
    });
    expect(p2After.stockQuantity).toBe(4);
  });

  it("PATCH /api/orders/:id/status with invalid transition should reject with 400", async () => {
    // Create an order
    const createRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        customerId: testCustomer.id,
        items: [{ productId: product1.id, quantity: 1 }],
        shippingAddress: "123 Test Street, Mumbai 400001",
      });

    const orderId = createRes.body.data.id;

    // Attempt illegal transition: PENDING directly to DELIVERED
    const patchRes = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        status: "DELIVERED",
      });

    expect(patchRes.status).toBe(400);
    expect(patchRes.body.success).toBe(false);
    expect(patchRes.body.error.code).toBe("INVALID_STATUS_TRANSITION");
  });

  it("PATCH /api/orders/:id/status to CANCELLED should restore stock exactly once", async () => {
    // Create an order buying 2 units of product1
    const p1Before = await prisma.product.findUniqueOrThrow({
      where: { id: product1.id },
    });
    const startingStock = p1Before.stockQuantity;

    const createRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        customerId: testCustomer.id,
        items: [{ productId: product1.id, quantity: 2 }],
        shippingAddress: "123 Test Street, Mumbai 400001",
      });

    const orderId = createRes.body.data.id;

    // Verify stock decremented
    const p1AfterOrder = await prisma.product.findUniqueOrThrow({
      where: { id: product1.id },
    });
    expect(p1AfterOrder.stockQuantity).toBe(startingStock - 2);

    // Cancel order
    const cancelRes = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        status: "CANCELLED",
        note: "Customer requested cancellation before dispatch",
      });

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe("CANCELLED");

    // Verify stock restored
    const p1AfterCancel = await prisma.product.findUniqueOrThrow({
      where: { id: product1.id },
    });
    expect(p1AfterCancel.stockQuantity).toBe(startingStock);

    // Attempt repeated cancellation on terminal state
    const repeatedCancelRes = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        status: "CANCELLED",
      });

    expect(repeatedCancelRes.status).toBe(400);

    // Verify stock did NOT increment again
    const p1AfterRepeat = await prisma.product.findUniqueOrThrow({
      where: { id: product1.id },
    });
    expect(p1AfterRepeat.stockQuantity).toBe(startingStock);
  });
});
