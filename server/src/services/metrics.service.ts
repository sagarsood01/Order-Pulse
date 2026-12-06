import { OrderStatus, type Prisma } from "@prisma/client";
import { prisma } from "../db/prisma.js";
import type { MetricsQuery } from "../schemas/metrics.schema.js";

export class MetricsService {
  /**
   * Metric Definitions:
   * - Total Orders: Total order count placed within the selected time window.
   * - Qualifying Revenue: Gross monetary sum of non-cancelled orders that are
   *   confirmed, processing, shipped, or delivered.
   * - Pending Orders: Orders awaiting confirmation/payment.
   * - Cancelled Orders: Orders terminated before fulfillment.
   * - Recent Orders: Latest orders created in descending chronological sequence.
   */
  async getDashboardMetrics(query: MetricsQuery) {
    const { startDate, endDate } = query;
    const dateFilter: Prisma.DateTimeFilter = {};

    if (startDate) {
      dateFilter.gte = new Date(startDate);
    }
    if (endDate) {
      dateFilter.lte = new Date(endDate);
    }

    const hasDateFilter = startDate || endDate;
    const baseWhere: Prisma.OrderWhereInput = hasDateFilter
      ? { createdAt: dateFilter }
      : {};

    // Parallel aggregation queries from PostgreSQL
    const [
      totalOrders,
      pendingOrders,
      processingOrders,
      shippedOrders,
      deliveredOrders,
      cancelledOrders,
      revenueResult,
      recentOrders,
    ] = await Promise.all([
      // 1. Total Orders
      prisma.order.count({ where: baseWhere }),

      // 2. Pending Orders
      prisma.order.count({
        where: { ...baseWhere, status: OrderStatus.PENDING },
      }),

      // 3. Processing Orders
      prisma.order.count({
        where: { ...baseWhere, status: OrderStatus.PROCESSING },
      }),

      // 4. Shipped Orders
      prisma.order.count({
        where: { ...baseWhere, status: OrderStatus.SHIPPED },
      }),

      // 5. Delivered Orders
      prisma.order.count({
        where: { ...baseWhere, status: OrderStatus.DELIVERED },
      }),

      // 6. Cancelled Orders
      prisma.order.count({
        where: { ...baseWhere, status: OrderStatus.CANCELLED },
      }),

      // 7. Qualifying Revenue: Sum totalAmount of non-cancelled orders
      prisma.order.aggregate({
        where: {
          ...baseWhere,
          status: {
            in: [
              OrderStatus.CONFIRMED,
              OrderStatus.PROCESSING,
              OrderStatus.SHIPPED,
              OrderStatus.DELIVERED,
            ],
          },
        },
        _sum: {
          totalAmount: true,
        },
      }),

      // 8. Recent 5 Orders
      prisma.order.findMany({
        where: baseWhere,
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          totalAmount: true,
          currency: true,
          createdAt: true,
          customer: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      }),
    ]);

    const revenue = Number(revenueResult._sum.totalAmount || 0);

    return {
      metrics: {
        totalOrders,
        qualifyingRevenue: revenue,
        pendingOrders,
        processingOrders,
        shippedOrders,
        deliveredOrders,
        cancelledOrders,
      },
      definitions: {
        totalOrders: "Total order count placed within the selected time window",
        qualifyingRevenue:
          "Sum of totalAmount for orders that are confirmed, processing, shipped, or delivered (excluding cancelled)",
        pendingOrders: "Orders awaiting payment or initial processing confirmation",
        cancelledOrders: "Orders terminated and inventory restored",
      },
      recentOrders,
    };
  }
}

export const metricsService = new MetricsService();
