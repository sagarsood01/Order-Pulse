import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";

describe("Phase 5: Full End-to-End System Integration", () => {
  let adminToken: string;
  let testCustomerId: string;
  let testProductId: string;
  let testProductSku: string;
  const initialStock = 20;
  const productPrice = 1500.0; // ₹1,500

  beforeAll(async () => {
    // 1. Authenticate as Admin
    const loginRes = await request(app).post("/api/auth/login").send({
      email: "admin@oms.local",
      password: "Admin@12345",
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.data.token).toBeDefined();
    adminToken = loginRes.body.data.token;
  });

  it("Task 5: should verify login, session persistence, and protected routes via /api/auth/me", async () => {
    // Unauthenticated request should be rejected
    const unauthRes = await request(app).get("/api/auth/me");
    expect(unauthRes.status).toBe(401);

    // Authenticated request with Bearer token should succeed
    const authRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(authRes.status).toBe(200);
    expect(authRes.body.success).toBe(true);
    expect(authRes.body.data.user.email).toBe("admin@oms.local");
    expect(authRes.body.data.user.role).toBe("ADMIN");
  });

  it("Task 3: should handle product creation, editing, stock changes, and activation in PostgreSQL", async () => {
    testProductSku = `E2E-PROD-${Date.now()}`;

    // 1. Create Product
    const createRes = await request(app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "E2E Pro Gaming Headset",
        sku: testProductSku,
        description: "Low-latency wireless audio headset with boom mic",
        price: productPrice,
        stockQuantity: initialStock,
        isActive: true,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    testProductId = createRes.body.data.id;
    expect(testProductId).toBeDefined();

    // Verify persisted in PostgreSQL
    const dbProduct = await prisma.product.findUnique({
      where: { id: testProductId },
    });
    expect(dbProduct).not.toBeNull();
    expect(dbProduct?.stockQuantity).toBe(initialStock);
    expect(Number(dbProduct?.price)).toBe(productPrice);

    // 2. Adjust Stock via Edit
    const adjustStockRes = await request(app)
      .patch(`/api/products/${testProductId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        stockQuantity: 25,
      });

    expect(adjustStockRes.status).toBe(200);
    expect(adjustStockRes.body.data.stockQuantity).toBe(25);

    const dbAdjusted = await prisma.product.findUnique({
      where: { id: testProductId },
    });
    expect(dbAdjusted?.stockQuantity).toBe(25);

    // 3. Deactivate Product
    const deactRes = await request(app)
      .patch(`/api/products/${testProductId}/deactivate`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deactRes.status).toBe(200);
    expect(deactRes.body.data.isActive).toBe(false);

    // 4. Reactivate Product
    const reactRes = await request(app)
      .patch(`/api/products/${testProductId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        isActive: true,
      });

    expect(reactRes.status).toBe(200);
    expect(reactRes.body.data.isActive).toBe(true);
  });

  it("Task 4: should create customer and verify data persistence in PostgreSQL", async () => {
    const uniqueEmail = `priya.e2e.${Date.now()}@example.com`;

    const custRes = await request(app)
      .post("/api/customers")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Priya Patel",
        email: uniqueEmail,
        phone: "+91-9876501234",
      });

    expect(custRes.status).toBe(201);
    expect(custRes.body.success).toBe(true);
    testCustomerId = custRes.body.data.id;
    expect(testCustomerId).toBeDefined();

    // Verify persisted in PostgreSQL
    const dbCustomer = await prisma.customer.findUnique({
      where: { id: testCustomerId },
    });
    expect(dbCustomer).not.toBeNull();
    expect(dbCustomer?.name).toBe("Priya Patel");
    expect(dbCustomer?.email).toBe(uniqueEmail.toLowerCase());
  });

  it("Task 8 & 9: should calculate order totals on server and decrement stock in PostgreSQL", async () => {
    // Current stock is 25. Order 4 items.
    const orderQty = 4;
    const expectedSubtotal = productPrice * orderQty; // 1500 * 4 = 6000
    const expectedTax = Math.round(expectedSubtotal * 0.18 * 100) / 100; // 1080.00
    const expectedShipping = expectedSubtotal >= 5000 ? 0.0 : 150.0; // 0.00
    const expectedTotal = expectedSubtotal + expectedTax + expectedShipping; // 7080.00

    const orderRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        customerId: testCustomerId,
        items: [{ productId: testProductId, quantity: orderQty }],
        shippingAddress: "45 Marine Lines, Mumbai 400020, Maharashtra",
        currency: "INR",
      });

    expect(orderRes.status).toBe(201);
    expect(orderRes.body.success).toBe(true);

    const createdOrder = orderRes.body.data;
    expect(Number(createdOrder.subtotal)).toBe(expectedSubtotal);
    expect(Number(createdOrder.tax)).toBe(expectedTax);
    expect(Number(createdOrder.shippingFee)).toBe(expectedShipping);
    expect(Number(createdOrder.totalAmount)).toBe(expectedTotal);
    expect(createdOrder.status).toBe("PENDING");

    // Real PostgreSQL check: Verify stock decremented by orderQty (25 - 4 = 21)
    const dbProductAfterOrder = await prisma.product.findUnique({
      where: { id: testProductId },
    });
    expect(dbProductAfterOrder?.stockQuantity).toBe(21);

    // Real PostgreSQL check: Verify initial OrderStatusHistory was created
    const history = await prisma.orderStatusHistory.findMany({
      where: { orderId: createdOrder.id },
    });
    expect(history.length).toBe(1);
    expect(history[0].newStatus).toBe("PENDING");
  });

  it("Task 9: should reject orders with insufficient stock and preserve inventory", async () => {
    // Current stock is 21. Attempt to order 50 items.
    const failRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        customerId: testCustomerId,
        items: [{ productId: testProductId, quantity: 50 }],
        shippingAddress: "45 Marine Lines, Mumbai 400020",
      });

    expect(failRes.status).toBe(400);
    expect(failRes.body.success).toBe(false);
    expect(failRes.body.error.code).toBe("INSUFFICIENT_STOCK");
    expect(failRes.body.error.message).toContain("Insufficient stock");

    // Real PostgreSQL check: Verify inventory unchanged at 21
    const dbProduct = await prisma.product.findUnique({
      where: { id: testProductId },
    });
    expect(dbProduct?.stockQuantity).toBe(21);
  });

  it("Task 2: should progress order through lifecycle states and persist status history", async () => {
    // Create an order for state progression
    const orderRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        customerId: testCustomerId,
        items: [{ productId: testProductId, quantity: 1 }],
        shippingAddress: "77 Residency Road, Bengaluru 560025",
      });

    const orderId = orderRes.body.data.id;

    // 1. PENDING -> CONFIRMED
    const confirmRes = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        status: "CONFIRMED",
        note: "Order confirmed by operations team",
      });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.status).toBe("CONFIRMED");

    // 2. CONFIRMED -> PROCESSING
    const processRes = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        status: "PROCESSING",
        note: "Items packed in fulfillment warehouse",
      });
    expect(processRes.status).toBe(200);
    expect(processRes.body.data.status).toBe("PROCESSING");

    // 3. PROCESSING -> SHIPPED
    const shipRes = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        status: "SHIPPED",
        note: "Handed over to BlueDart courier, Tracking: BD-98765432",
      });
    expect(shipRes.status).toBe(200);
    expect(shipRes.body.data.status).toBe("SHIPPED");

    // 4. SHIPPED -> DELIVERED
    const deliverRes = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        status: "DELIVERED",
        note: "Delivered to customer doorstep",
      });
    expect(deliverRes.status).toBe(200);
    expect(deliverRes.body.data.status).toBe("DELIVERED");

    // 5. Attempt invalid transition from terminal state (DELIVERED -> CANCELLED)
    const invalidRes = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        status: "CANCELLED",
        note: "Attempt invalid cancel on delivered",
      });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe("INVALID_STATUS_TRANSITION");

    // Verify all history entries in PostgreSQL
    const history = await prisma.orderStatusHistory.findMany({
      where: { orderId },
      orderBy: { createdAt: "asc" },
    });
    expect(history.length).toBe(5); // Initial PENDING + 4 transitions
    expect(history[1].newStatus).toBe("CONFIRMED");
    expect(history[2].newStatus).toBe("PROCESSING");
    expect(history[3].newStatus).toBe("SHIPPED");
    expect(history[4].newStatus).toBe("DELIVERED");
  });

  it("Task 9: should cancel order and restore stock in PostgreSQL", async () => {
    // Current stock before order: check DB
    const prodBefore = await prisma.product.findUniqueOrThrow({
      where: { id: testProductId },
    });
    const stockBeforeOrder = prodBefore.stockQuantity;

    // Place an order for 3 items
    const orderQty = 3;
    const orderRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        customerId: testCustomerId,
        items: [{ productId: testProductId, quantity: orderQty }],
        shippingAddress: "12 Marine Drive, Mumbai",
      });

    const orderId = orderRes.body.data.id;

    // Stock should now be decremented
    const prodAfterOrder = await prisma.product.findUniqueOrThrow({
      where: { id: testProductId },
    });
    expect(prodAfterOrder.stockQuantity).toBe(stockBeforeOrder - orderQty);

    // Cancel order
    const cancelRes = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        status: "CANCELLED",
        note: "Customer cancelled prior to dispatch; inventory restored",
      });

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe("CANCELLED");

    // Real PostgreSQL check: Verify stock was restored back to stockBeforeOrder!
    const prodAfterCancel = await prisma.product.findUniqueOrThrow({
      where: { id: testProductId },
    });
    expect(prodAfterCancel.stockQuantity).toBe(stockBeforeOrder);

    // Verify status history has CANCELLED
    const cancelHistory = await prisma.orderStatusHistory.findFirst({
      where: { orderId, newStatus: "CANCELLED" },
    });
    expect(cancelHistory).not.toBeNull();
    expect(cancelHistory?.note).toContain("inventory restored");
  });

  it("Task 2: should record payments and link them to orders", async () => {
    // Create an order
    const orderRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        customerId: testCustomerId,
        items: [{ productId: testProductId, quantity: 1 }],
        shippingAddress: "90 MG Road, Pune",
      });

    const order = orderRes.body.data;
    const paymentAmount = Number(order.totalAmount);
    const txnRef = `UPI-TXN-${Date.now()}`;

    const payRes = await request(app)
      .post(`/api/orders/${order.id}/payments`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        amount: paymentAmount,
        method: "UPI",
        status: "COMPLETED",
        transactionReference: txnRef,
      });

    expect(payRes.status).toBe(201);
    expect(payRes.body.success).toBe(true);
    expect(payRes.body.data.method).toBe("UPI");
    expect(payRes.body.data.status).toBe("COMPLETED");

    // Real PostgreSQL check: Verify payment persisted in DB
    const dbPayment = await prisma.payment.findFirst({
      where: { orderId: order.id, transactionReference: txnRef },
    });
    expect(dbPayment).not.toBeNull();
    expect(Number(dbPayment?.amount)).toBe(paymentAmount);
  });

  it("Task 1: should reflect real database metrics on the dashboard", async () => {
    const metricsRes = await request(app)
      .get("/api/metrics/dashboard")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(metricsRes.status).toBe(200);
    expect(metricsRes.body.success).toBe(true);

    const { metrics, recentOrders } = metricsRes.body.data;

    // Verify metrics are numbers computed from real database records
    expect(typeof metrics.totalOrders).toBe("number");
    expect(typeof metrics.qualifyingRevenue).toBe("number");
    expect(typeof metrics.pendingOrders).toBe("number");
    expect(typeof metrics.deliveredOrders).toBe("number");
    expect(typeof metrics.cancelledOrders).toBe("number");
    expect(Array.isArray(recentOrders)).toBe(true);
    expect(recentOrders.length).toBeGreaterThan(0);

    // Cross-verify with direct PostgreSQL counts
    const dbTotalOrders = await prisma.order.count();
    expect(metrics.totalOrders).toBe(dbTotalOrders);
  });

  it("Task 4: should return associated order history for customer details", async () => {
    const custRes = await request(app)
      .get(`/api/customers/${testCustomerId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(custRes.status).toBe(200);
    expect(custRes.body.success).toBe(true);

    const customer = custRes.body.data;
    expect(customer.id).toBe(testCustomerId);
    expect(Array.isArray(customer.orders)).toBe(true);
    expect(customer.orders.length).toBeGreaterThan(0);
    expect(customer.orders[0].orderNumber).toBeDefined();
    expect(customer.orders[0].status).toBeDefined();
  });
});
