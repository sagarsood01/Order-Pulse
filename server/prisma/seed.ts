import {
  PrismaClient,
  Role,
  OrderStatus,
  PaymentStatus,
  PaymentMethod,
} from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_PROD_SEED !== "true") {
    console.error("⛔ SEED ABORTED: Database seeding of demo accounts is prohibited in production.");
    console.error("   To bypass this safety check explicitly, set ALLOW_PROD_SEED=true.");
    process.exit(1);
  }

  console.log("🌱 Executing repeatable database seed for Phase 2...");

  // -------------------------------------------------------------
  // 1. Users (Internal Staff & Development Demo Accounts)
  // -------------------------------------------------------------
  console.log("  → Seeding Users...");
  
  // NOTE: Password hashes are bcrypt hashes of "Admin@12345" for local development only.
  // In production environments, passwords must be securely hashed and rotated.
  const demoPasswordHash =
    "$2b$10$ZVAIjZn6m0FpJfoBKD9Y0emKJEMm2USijej7JNrXnbx45Z.fnCRfe";

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@oms.local" },
    update: {
      name: "Demo Admin",
      role: Role.ADMIN,
      passwordHash: demoPasswordHash,
    },
    create: {
      name: "Demo Admin",
      email: "admin@oms.local",
      passwordHash: demoPasswordHash,
      role: Role.ADMIN,
    },
  });

  const managerUser = await prisma.user.upsert({
    where: { email: "manager@oms.local" },
    update: {
      name: "Operations Manager",
      role: Role.MANAGER,
      passwordHash: demoPasswordHash,
    },
    create: {
      name: "Operations Manager",
      email: "manager@oms.local",
      passwordHash: demoPasswordHash,
      role: Role.MANAGER,
    },
  });

  const staffUser = await prisma.user.upsert({
    where: { email: "staff@oms.local" },
    update: {
      name: "Warehouse Dispatcher",
      role: Role.STAFF,
      passwordHash: demoPasswordHash,
    },
    create: {
      name: "Warehouse Dispatcher",
      email: "staff@oms.local",
      passwordHash: demoPasswordHash,
      role: Role.STAFF,
    },
  });

  // Seed Customer User accounts for authentication
  const customerUser1 = await prisma.user.upsert({
    where: { email: "aarav.sharma@example.com" },
    update: {
      name: "Aarav Sharma",
      role: Role.CUSTOMER,
      passwordHash: demoPasswordHash,
    },
    create: {
      name: "Aarav Sharma",
      email: "aarav.sharma@example.com",
      passwordHash: demoPasswordHash,
      role: Role.CUSTOMER,
    },
  });

  const customerUser2 = await prisma.user.upsert({
    where: { email: "pooja.patel@example.com" },
    update: {
      name: "Pooja Patel",
      role: Role.CUSTOMER,
      passwordHash: demoPasswordHash,
    },
    create: {
      name: "Pooja Patel",
      email: "pooja.patel@example.com",
      passwordHash: demoPasswordHash,
      role: Role.CUSTOMER,
    },
  });

  // -------------------------------------------------------------
  // 2. Customers
  // -------------------------------------------------------------
  console.log("  → Seeding Customers...");
  const customer1 = await prisma.customer.upsert({
    where: { email: "aarav.sharma@example.com" },
    update: {
      name: "Aarav Sharma",
      phone: "+91-9876543210",
      userId: customerUser1.id,
    },
    create: {
      name: "Aarav Sharma",
      email: "aarav.sharma@example.com",
      phone: "+91-9876543210",
      userId: customerUser1.id,
    },
  });

  const customer2 = await prisma.customer.upsert({
    where: { email: "pooja.patel@example.com" },
    update: {
      name: "Pooja Patel",
      phone: "+91-9812345678",
      userId: customerUser2.id,
    },
    create: {
      name: "Pooja Patel",
      email: "pooja.patel@example.com",
      phone: "+91-9812345678",
      userId: customerUser2.id,
    },
  });

  const customer3 = await prisma.customer.upsert({
    where: { email: "vikram.rao@example.com" },
    update: {
      name: "Vikram Rao",
      phone: "+91-9765432109",
    },
    create: {
      name: "Vikram Rao",
      email: "vikram.rao@example.com",
      phone: "+91-9765432109",
    },
  });

  // -------------------------------------------------------------
  // 3. Products
  // -------------------------------------------------------------
  console.log("  → Seeding Products...");
  const productKeyboard = await prisma.product.upsert({
    where: { sku: "PROD-TECH-001" },
    update: {
      name: "Ergonomic Mechanical Keyboard",
      price: 4499.0,
      stockQuantity: 120,
      isActive: true,
    },
    create: {
      name: "Ergonomic Mechanical Keyboard",
      sku: "PROD-TECH-001",
      description: "Tactile mechanical switches with per-key RGB backlighting.",
      price: 4499.0,
      stockQuantity: 120,
      isActive: true,
    },
  });

  const productMouse = await prisma.product.upsert({
    where: { sku: "PROD-TECH-002" },
    update: {
      name: "Precision Wireless Mouse",
      price: 1999.0,
      stockQuantity: 250,
      isActive: true,
    },
    create: {
      name: "Precision Wireless Mouse",
      sku: "PROD-TECH-002",
      description: "Dual-mode 2.4GHz and Bluetooth wireless optical mouse.",
      price: 1999.0,
      stockQuantity: 250,
      isActive: true,
    },
  });

  const productMonitor = await prisma.product.upsert({
    where: { sku: "PROD-MON-003" },
    update: {
      name: "27-inch 4K IPS Monitor",
      price: 24999.0,
      stockQuantity: 40,
      isActive: true,
    },
    create: {
      name: "27-inch 4K IPS Monitor",
      sku: "PROD-MON-003",
      description: "Ultra HD 3840x2160 professional IPS panel with 99% sRGB.",
      price: 24999.0,
      stockQuantity: 40,
      isActive: true,
    },
  });

  const productHeadphones = await prisma.product.upsert({
    where: { sku: "PROD-AUD-004" },
    update: {
      name: "Studio Noise-Canceling Headphones",
      price: 6999.0,
      stockQuantity: 85,
      isActive: true,
    },
    create: {
      name: "Studio Noise-Canceling Headphones",
      sku: "PROD-AUD-004",
      description: "Over-ear active noise canceling with 40-hour playback.",
      price: 6999.0,
      stockQuantity: 85,
      isActive: true,
    },
  });

  const productHub = await prisma.product.upsert({
    where: { sku: "PROD-ACC-005" },
    update: {
      name: "Aluminum USB-C Multiport Hub",
      price: 2499.0,
      stockQuantity: 300,
      isActive: true,
    },
    create: {
      name: "Aluminum USB-C Multiport Hub",
      sku: "PROD-ACC-005",
      description: "7-in-1 USB-C adapter with HDMI 4K, USB 3.0, and 100W PD.",
      price: 2499.0,
      stockQuantity: 300,
      isActive: true,
    },
  });

  // -------------------------------------------------------------
  // 4. Orders, Price Snapshots, Payments & Status History
  // -------------------------------------------------------------
  console.log("  → Seeding Orders, Items, Payments & Audit Trail...");

  // Helper for repeatable order sync
  async function seedOrder(orderData: {
    orderNumber: string;
    customerId: string;
    status: OrderStatus;
    subtotal: number;
    tax: number;
    shippingFee: number;
    totalAmount: number;
    currency: string;
    shippingAddress: string;
    items: {
      productId: string;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
    }[];
    payments: {
      amount: number;
      method: PaymentMethod;
      status: PaymentStatus;
      transactionReference?: string;
    }[];
    statusHistory: {
      previousStatus: OrderStatus | null;
      newStatus: OrderStatus;
      note?: string;
      changedByUserId?: string;
    }[];
  }) {
    const existing = await prisma.order.findUnique({
      where: { orderNumber: orderData.orderNumber },
    });

    if (existing) {
      await prisma.orderItem.deleteMany({ where: { orderId: existing.id } });
      await prisma.payment.deleteMany({ where: { orderId: existing.id } });
      await prisma.orderStatusHistory.deleteMany({
        where: { orderId: existing.id },
      });

      return prisma.order.update({
        where: { id: existing.id },
        data: {
          customerId: orderData.customerId,
          status: orderData.status,
          subtotal: orderData.subtotal,
          tax: orderData.tax,
          shippingFee: orderData.shippingFee,
          totalAmount: orderData.totalAmount,
          currency: orderData.currency,
          shippingAddress: orderData.shippingAddress,
          items: { create: orderData.items },
          payments: { create: orderData.payments },
          statusHistory: { create: orderData.statusHistory },
        },
      });
    }

    return prisma.order.create({
      data: {
        orderNumber: orderData.orderNumber,
        customerId: orderData.customerId,
        status: orderData.status,
        subtotal: orderData.subtotal,
        tax: orderData.tax,
        shippingFee: orderData.shippingFee,
        totalAmount: orderData.totalAmount,
        currency: orderData.currency,
        shippingAddress: orderData.shippingAddress,
        items: { create: orderData.items },
        payments: { create: orderData.payments },
        statusHistory: { create: orderData.statusHistory },
      },
    });
  }

  // Order 1: Delivered Order (Multi-item)
  const order1 = await seedOrder({
    orderNumber: "ORD-2026-001",
    customerId: customer1.id,
    status: OrderStatus.DELIVERED,
    subtotal: 6498.0,
    tax: 1169.64,
    shippingFee: 0.0,
    totalAmount: 7667.64,
    currency: "INR",
    shippingAddress: "Apt 501, Horizon Towers, Worli, Mumbai 400018",
    items: [
      {
        productId: productKeyboard.id,
        quantity: 1,
        unitPrice: 4499.0, // Historical price snapshot
        lineTotal: 4499.0,
      },
      {
        productId: productMouse.id,
        quantity: 1,
        unitPrice: 1999.0, // Historical price snapshot
        lineTotal: 1999.0,
      },
    ],
    payments: [
      {
        amount: 7667.64,
        method: PaymentMethod.UPI,
        status: PaymentStatus.COMPLETED,
        transactionReference: "UPI-REF-20261011-001",
      },
    ],
    statusHistory: [
      {
        previousStatus: null,
        newStatus: OrderStatus.PENDING,
        note: "Order placed online via storefront",
      },
      {
        previousStatus: OrderStatus.PENDING,
        newStatus: OrderStatus.CONFIRMED,
        note: "UPI transaction verified",
        changedByUserId: adminUser.id,
      },
      {
        previousStatus: OrderStatus.CONFIRMED,
        newStatus: OrderStatus.PROCESSING,
        note: "Inventory picked and packed at Mumbai fulfillment hub",
        changedByUserId: staffUser.id,
      },
      {
        previousStatus: OrderStatus.PROCESSING,
        newStatus: OrderStatus.SHIPPED,
        note: "Dispatched with BlueDart AWB #981240192",
        changedByUserId: staffUser.id,
      },
      {
        previousStatus: OrderStatus.SHIPPED,
        newStatus: OrderStatus.DELIVERED,
        note: "Delivered to customer front desk",
        changedByUserId: managerUser.id,
      },
    ],
  });

  // Order 2: Processing Order (High value multi-item)
  const order2 = await seedOrder({
    orderNumber: "ORD-2026-002",
    customerId: customer2.id,
    status: OrderStatus.PROCESSING,
    subtotal: 29997.0,
    tax: 5399.46,
    shippingFee: 250.0,
    totalAmount: 35646.46,
    currency: "INR",
    shippingAddress: "Villa 14, Palm Meadows, Whitefield, Bengaluru 560066",
    items: [
      {
        productId: productMonitor.id,
        quantity: 1,
        unitPrice: 24999.0,
        lineTotal: 24999.0,
      },
      {
        productId: productHub.id,
        quantity: 2,
        unitPrice: 2499.0,
        lineTotal: 4998.0,
      },
    ],
    payments: [
      {
        amount: 35646.46,
        method: PaymentMethod.CREDIT_CARD,
        status: PaymentStatus.COMPLETED,
        transactionReference: "CC-REF-20261011-002",
      },
    ],
    statusHistory: [
      {
        previousStatus: null,
        newStatus: OrderStatus.PENDING,
        note: "Customer order placed",
      },
      {
        previousStatus: OrderStatus.PENDING,
        newStatus: OrderStatus.CONFIRMED,
        note: "Credit card pre-authorization captured",
        changedByUserId: adminUser.id,
      },
      {
        previousStatus: OrderStatus.CONFIRMED,
        newStatus: OrderStatus.PROCESSING,
        note: "Awaiting final quality check at Bengaluru warehouse",
        changedByUserId: staffUser.id,
      },
    ],
  });

  // Order 3: Pending Order (Cash on delivery)
  const order3 = await seedOrder({
    orderNumber: "ORD-2026-003",
    customerId: customer3.id,
    status: OrderStatus.PENDING,
    subtotal: 6999.0,
    tax: 1259.82,
    shippingFee: 150.0,
    totalAmount: 8408.82,
    currency: "INR",
    shippingAddress: "Plot 42, Jubilee Hills, Hyderabad 500033",
    items: [
      {
        productId: productHeadphones.id,
        quantity: 1,
        unitPrice: 6999.0,
        lineTotal: 6999.0,
      },
    ],
    payments: [
      {
        amount: 8408.82,
        method: PaymentMethod.CASH_ON_DELIVERY,
        status: PaymentStatus.PENDING,
      },
    ],
    statusHistory: [
      {
        previousStatus: null,
        newStatus: OrderStatus.PENDING,
        note: "Awaiting customer OTP verification for COD",
      },
    ],
  });

  console.log("✅ Seed finished successfully!");
  console.log(`   - Users seeded: 3 (${adminUser.email}, ${managerUser.email}, ${staffUser.email})`);
  console.log(`   - Customers seeded: 3 (${customer1.email}, ${customer2.email}, ${customer3.email})`);
  console.log(`   - Products seeded: 5 (${productKeyboard.sku}, ${productMouse.sku}, ${productMonitor.sku}, ${productHeadphones.sku}, ${productHub.sku})`);
  console.log(`   - Orders seeded: 3 (${order1.orderNumber}, ${order2.orderNumber}, ${order3.orderNumber})`);
}

main()
  .catch((e) => {
    console.error("❌ Seed script error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
