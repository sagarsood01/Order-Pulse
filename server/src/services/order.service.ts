import {
  OrderStatus,
  PaymentStatus,
  PaymentMethod,
  Role,
  type Prisma,
} from "@prisma/client";
import { prisma } from "../db/prisma.js";
import { AppError } from "../middlewares/errorHandler.js";
import { generateOrderNumber } from "../utils/orderNumber.js";
import type { AuthenticatedUser } from "../types/express.js";
import type {
  CreateOrderInput,
  UpdateOrderStatusInput,
  RecordPaymentInput,
  ListOrdersQuery,
} from "../schemas/order.schema.js";

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
  [OrderStatus.PROCESSING]: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED, OrderStatus.CANCELLED],
  [OrderStatus.DELIVERED]: [], // Terminal state
  [OrderStatus.CANCELLED]: [], // Terminal state
};

const roundToTwo = (num: number): number => {
  return Math.round((num + Number.EPSILON) * 100) / 100;
};

export class OrderService {
  async createOrder(input: CreateOrderInput, user: AuthenticatedUser) {
    // 1. Determine customer ID
    let customerId = input.customerId;

    if (user.role === Role.CUSTOMER) {
      if (!user.customerId) {
        throw new AppError(
          "Customer profile not linked to your user account",
          400,
          "NO_CUSTOMER_PROFILE"
        );
      }
      customerId = user.customerId;
    } else if (!customerId) {
      throw new AppError(
        "customerId is required when creating an order on behalf of a customer",
        400,
        "CUSTOMER_ID_REQUIRED"
      );
    }

    // 2. Verify Customer Exists
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");
    }

    // 3. Aggregate item quantities to prevent duplicate product line errors
    const aggregatedQuantities = new Map<string, number>();
    for (const item of input.items) {
      const current = aggregatedQuantities.get(item.productId) || 0;
      aggregatedQuantities.set(item.productId, current + item.quantity);
    }

    const productIds = Array.from(aggregatedQuantities.keys());

    // 4. Fetch Products and validate active status & stock
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
    });

    if (products.length !== productIds.length) {
      throw new AppError(
        "One or more requested products could not be found",
        404,
        "PRODUCT_NOT_FOUND"
      );
    }

    // Map products for quick lookup
    const productMap = new Map(products.map((p) => [p.id, p]));

    let calculatedSubtotal = 0;
    const orderItemsToCreate: {
      productId: string;
      productName: string;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
    }[] = [];

    for (const [productId, quantity] of aggregatedQuantities.entries()) {
      const product = productMap.get(productId)!;

      if (!product.isActive) {
        throw new AppError(
          `Product "${product.name}" (SKU: ${product.sku}) is inactive and cannot be ordered`,
          400,
          "INACTIVE_PRODUCT"
        );
      }

      if (product.stockQuantity < quantity) {
        throw new AppError(
          `Insufficient stock for "${product.name}" (SKU: ${product.sku}). Available: ${product.stockQuantity}, Requested: ${quantity}`,
          400,
          "INSUFFICIENT_STOCK"
        );
      }

      // Snapshot unit price from DB, never client
      const unitPrice = Number(product.price);
      const lineTotal = roundToTwo(unitPrice * quantity);
      calculatedSubtotal += lineTotal;

      orderItemsToCreate.push({
        productId,
        productName: product.name,
        quantity,
        unitPrice,
        lineTotal,
      });
    }

    // Calculate totals on server
    const subtotal = roundToTwo(calculatedSubtotal);
    const tax = roundToTwo(subtotal * 0.18); // 18% standard GST
    const shippingFee = subtotal >= 5000 ? 0.0 : 150.0;
    const totalAmount = roundToTwo(subtotal + tax + shippingFee);
    const orderNumber = generateOrderNumber();

    // 5. Execute in atomic transaction with concurrency protection
    return prisma.$transaction(async (tx) => {
      // Concurrency check: Atomic conditional decrement
      for (const item of orderItemsToCreate) {
        const updateResult = await tx.product.updateMany({
          where: {
            id: item.productId,
            stockQuantity: { gte: item.quantity },
            isActive: true,
          },
          data: {
            stockQuantity: { decrement: item.quantity },
          },
        });

        if (updateResult.count === 0) {
          throw new AppError(
            `Concurrent stock update conflict: Insufficient inventory remaining for product "${item.productName}"`,
            409,
            "STOCK_CONCURRENCY_CONFLICT"
          );
        }
      }

      // Create Order & Line Items
      const createdOrder = await tx.order.create({
        data: {
          orderNumber,
          customerId,
          status: OrderStatus.PENDING,
          subtotal,
          tax,
          shippingFee,
          totalAmount,
          currency: input.currency || "INR",
          shippingAddress: input.shippingAddress,
          items: {
            create: orderItemsToCreate.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              lineTotal: item.lineTotal,
            })),
          },
          statusHistory: {
            create: {
              previousStatus: null,
              newStatus: OrderStatus.PENDING,
              note: "Order created successfully",
              changedByUserId: user.id,
            },
          },
        },
        include: {
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  sku: true,
                },
              },
            },
          },
          customer: true,
          statusHistory: true,
        },
      });

      return createdOrder;
    });
  }

  async listOrders(query: ListOrdersQuery, user: AuthenticatedUser) {
    const { page, limit, status, customerId, startDate, endDate, search } = query;

    const where: Prisma.OrderWhereInput = {};

    // Customer role is strictly restricted to viewing only their own orders
    if (user.role === Role.CUSTOMER) {
      where.customerId = user.customerId || "non-existent-customer-id";
    } else if (customerId) {
      where.customerId = customerId;
    }

    if (status) {
      where.status = status;
    }

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }

    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: "insensitive" } },
        { customer: { name: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [total, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  sku: true,
                },
              },
            },
          },
          payments: {
            select: {
              id: true,
              amount: true,
              method: true,
              status: true,
              transactionReference: true,
            },
          },
        },
      }),
    ]);

    const totalPages = Math.ceil(total / limit) || 1;

    return {
      orders,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  async getOrderById(id: string, user: AuthenticatedUser) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        customer: true,
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                price: true,
                stockQuantity: true,
              },
            },
          },
        },
        payments: true,
        statusHistory: {
          orderBy: { createdAt: "asc" },
          include: {
            changedBy: {
              select: {
                id: true,
                name: true,
                role: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      throw new AppError("Order not found", 404, "ORDER_NOT_FOUND");
    }

    if (user.role === Role.CUSTOMER && order.customerId !== user.customerId) {
      throw new AppError(
        "You do not have permission to view this order",
        403,
        "FORBIDDEN"
      );
    }

    return order;
  }

  async updateOrderStatus(
    orderId: string,
    input: UpdateOrderStatusInput,
    user: AuthenticatedUser
  ) {
    const { status: newStatus, note } = input;

    return prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });

      if (!order) {
        throw new AppError("Order not found", 404, "ORDER_NOT_FOUND");
      }

      // Customer may only cancel their own PENDING order
      if (user.role === Role.CUSTOMER) {
        if (order.customerId !== user.customerId) {
          throw new AppError(
            "You cannot modify orders belonging to another customer",
            403,
            "FORBIDDEN"
          );
        }
        if (newStatus !== OrderStatus.CANCELLED) {
          throw new AppError(
            "Customers may only request order cancellation",
            403,
            "FORBIDDEN"
          );
        }
        if (order.status !== OrderStatus.PENDING) {
          throw new AppError(
            "Orders that are confirmed or processing cannot be cancelled directly by customer",
            400,
            "CANNOT_CANCEL"
          );
        }
      }

      // Validate State Machine
      const allowedNextStates = ALLOWED_TRANSITIONS[order.status];
      if (!allowedNextStates.includes(newStatus)) {
        throw new AppError(
          `Invalid status transition from "${order.status}" to "${newStatus}". Allowed transitions: [${allowedNextStates.join(", ")}]`,
          400,
          "INVALID_STATUS_TRANSITION"
        );
      }

      // Handle Cancellation and Inventory Restoration
      if (newStatus === OrderStatus.CANCELLED) {
        // Since order.status was verified != CANCELLED above, inventory is restored exactly once!
        for (const item of order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: {
              stockQuantity: { increment: item.quantity },
            },
          });
        }
      }

      // Concurrency check: Ensure status has not changed concurrently
      const updateResult = await tx.order.updateMany({
        where: {
          id: orderId,
          status: order.status,
        },
        data: {
          status: newStatus,
        },
      });

      if (updateResult.count === 0) {
        throw new AppError(
          "Concurrent status modification conflict: Order status changed while processing",
          409,
          "CONCURRENT_ORDER_UPDATE_CONFLICT"
        );
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          previousStatus: order.status,
          newStatus,
          note: note || `Order transitioned from ${order.status} to ${newStatus}`,
          changedByUserId: user.id,
        },
      });

      const updatedOrder = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: {
          statusHistory: {
            orderBy: { createdAt: "desc" },
            take: 5,
          },
        },
      });

      return updatedOrder;
    });
  }

  async recordPayment(
    orderId: string,
    input: RecordPaymentInput,
    user: AuthenticatedUser
  ) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        payments: true,
      },
    });

    if (!order) {
      throw new AppError("Order not found", 404, "ORDER_NOT_FOUND");
    }

    if (user.role === Role.CUSTOMER && order.customerId !== user.customerId) {
      throw new AppError(
        "You do not have permission to record payments on this order",
        403,
        "FORBIDDEN"
      );
    }

    if (order.status === OrderStatus.CANCELLED) {
      throw new AppError(
        "Payments cannot be applied to cancelled orders",
        400,
        "ORDER_CANCELLED"
      );
    }

    // Balance check: Ensure recorded payments do not exceed remaining unpaid balance
    const totalPaid = order.payments
      .filter((p) => p.status === PaymentStatus.COMPLETED)
      .reduce((sum, p) => sum + Number(p.amount), 0);
    const remainingBalance = roundToTwo(Number(order.totalAmount) - totalPaid);

    if (
      input.status === PaymentStatus.COMPLETED &&
      input.amount > remainingBalance + 0.01
    ) {
      throw new AppError(
        `Payment amount (₹${input.amount}) exceeds remaining unpaid balance of ₹${remainingBalance.toFixed(2)}`,
        400,
        "EXCESS_PAYMENT_AMOUNT"
      );
    }

    // Security rule: Do not claim payment succeeded unless confirmed by reference
    if (
      input.status === PaymentStatus.COMPLETED &&
      input.method !== PaymentMethod.CASH_ON_DELIVERY &&
      !input.transactionReference
    ) {
      throw new AppError(
        "A verifiable transactionReference is required to record a COMPLETED payment",
        400,
        "TRANSACTION_REF_REQUIRED"
      );
    }

    return prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          orderId,
          amount: input.amount,
          method: input.method,
          status: input.status,
          transactionReference: input.transactionReference,
        },
      });

      // Auto-advance PENDING order to CONFIRMED upon successful payment
      if (
        input.status === PaymentStatus.COMPLETED &&
        order.status === OrderStatus.PENDING
      ) {
        await tx.order.update({
          where: { id: orderId },
          data: {
            status: OrderStatus.CONFIRMED,
            statusHistory: {
              create: {
                previousStatus: OrderStatus.PENDING,
                newStatus: OrderStatus.CONFIRMED,
                note: `Order auto-confirmed via successful ${input.method} payment`,
                changedByUserId: user.id,
              },
            },
          },
        });
      }

      return payment;
    });
  }
}

export const orderService = new OrderService();
