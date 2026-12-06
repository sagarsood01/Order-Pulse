"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { AppLayout } from "@/components/layout/AppLayout";
import { MetricCard } from "@/components/ui/MetricCard";
import { Card } from "@/components/ui/Card";
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from "@/components/ui/Table";
import { OrderStatusBadge } from "@/components/ui/Badge";
import { MetricCardSkeleton, TableSkeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import {
  OrdersIcon,
  RefreshIcon,
  EyeIcon,
} from "@/components/icons";
import { api, type DashboardMetrics } from "@/lib/api";
import { formatCurrency, formatDateTime } from "@/lib/utils";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<"all" | "30d" | "7d">("all");

  const loadMetrics = useCallback((showSkeleton = false) => {
    if (showSkeleton) setLoading(true);
    setError(null);
    let startDate: string | undefined = undefined;
    const now = new Date();

    if (dateRange === "7d") {
      const d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      startDate = d.toISOString();
    } else if (dateRange === "30d") {
      const d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      startDate = d.toISOString();
    }

    return api.metrics
      .getDashboard({ startDate })
      .then((res) => {
        setData(res);
      })
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load dashboard metrics from backend API"
        );
      })
      .finally(() => {
        setLoading(false);
      });
  }, [dateRange]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  const metrics = data?.metrics;
  const recentOrders = data?.recentOrders || [];

  return (
    <AppLayout
      title="Operations Dashboard"
      description="Live metrics, order throughput, and recent system transactions."
      actions={
        <div className="flex items-center gap-2">
          {/* Date range filter */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setDateRange("all")}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                dateRange === "all"
                  ? "bg-slate-100 text-slate-900 font-semibold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              All Time
            </button>
            <button
              type="button"
              onClick={() => setDateRange("30d")}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                dateRange === "30d"
                  ? "bg-slate-100 text-slate-900 font-semibold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Last 30 Days
            </button>
            <button
              type="button"
              onClick={() => setDateRange("7d")}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                dateRange === "7d"
                  ? "bg-slate-100 text-slate-900 font-semibold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Last 7 Days
            </button>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => loadMetrics(true)}
            loading={loading}
            icon={<RefreshIcon size={14} />}
            title="Refresh metrics"
          >
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      }
    >
      {error ? (
        <ErrorState message={error} onRetry={() => loadMetrics(true)} />
      ) : (
        <div className="space-y-6">
          {/* Metric KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {loading ? (
              <>
                <MetricCardSkeleton />
                <MetricCardSkeleton />
                <MetricCardSkeleton />
                <MetricCardSkeleton />
              </>
            ) : metrics ? (
              <>
                <MetricCard
                  title="Qualifying Revenue"
                  value={formatCurrency(metrics.qualifyingRevenue, "INR")}
                  subtitle="Non-cancelled fulfilled & confirmed"
                  tooltip={data?.definitions.qualifyingRevenue}
                  icon={
                    <span className="font-semibold text-xs text-indigo-600">
                      ₹
                    </span>
                  }
                />
                <MetricCard
                  title="Total Orders"
                  value={metrics.totalOrders}
                  subtitle="Recorded in selected period"
                  tooltip={data?.definitions.totalOrders}
                  icon={<OrdersIcon size={16} />}
                />
                <MetricCard
                  title="Pending Orders"
                  value={metrics.pendingOrders}
                  subtitle="Awaiting confirmation/payment"
                  tooltip={data?.definitions.pendingOrders}
                  trend={
                    metrics.pendingOrders > 0
                      ? `${metrics.pendingOrders} need attention`
                      : "None pending"
                  }
                  trendType={metrics.pendingOrders > 0 ? "negative" : "neutral"}
                />
                <MetricCard
                  title="Cancelled Orders"
                  value={metrics.cancelledOrders}
                  subtitle="Restored to stock inventory"
                  tooltip={data?.definitions.cancelledOrders}
                />
              </>
            ) : null}
          </div>

          {/* Breakdown & Recent Orders Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Status Breakdown */}
            <Card
              title="Order Status Breakdown"
              description="Current distribution across fulfillment stages"
              className="lg:col-span-1"
            >
              {loading ? (
                <div className="space-y-3 py-2">
                  <div className="h-4 bg-slate-100 rounded-sm animate-pulse" />
                  <div className="h-4 bg-slate-100 rounded-sm animate-pulse" />
                  <div className="h-4 bg-slate-100 rounded-sm animate-pulse" />
                  <div className="h-4 bg-slate-100 rounded-sm animate-pulse" />
                </div>
              ) : metrics ? (
                <div className="space-y-4">
                  {[
                    {
                      label: "Pending",
                      count: metrics.pendingOrders,
                      badgeVariant: "amber",
                      color: "bg-amber-500",
                    },
                    {
                      label: "Processing",
                      count: metrics.processingOrders,
                      badgeVariant: "purple",
                      color: "bg-purple-500",
                    },
                    {
                      label: "Shipped",
                      count: metrics.shippedOrders,
                      badgeVariant: "indigo",
                      color: "bg-indigo-500",
                    },
                    {
                      label: "Delivered",
                      count: metrics.deliveredOrders,
                      badgeVariant: "emerald",
                      color: "bg-emerald-500",
                    },
                    {
                      label: "Cancelled",
                      count: metrics.cancelledOrders,
                      badgeVariant: "rose",
                      color: "bg-rose-500",
                    },
                  ].map((item) => {
                    const percentage =
                      metrics.totalOrders > 0
                        ? Math.round((item.count / metrics.totalOrders) * 100)
                        : 0;

                    return (
                      <div key={item.label} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-medium">
                          <span className="text-slate-700">{item.label}</span>
                          <span className="text-slate-500">
                            {item.count} ({percentage}%)
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-1.5 rounded-full ${item.color}`}
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </Card>

            {/* Recent Orders Table */}
            <Card
              title="Recent Orders"
              description="Latest customer transactions received"
              action={
                <Link
                  href="/orders"
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  View All Orders &rarr;
                </Link>
              }
              className="lg:col-span-2"
            >
              {loading ? (
                <TableSkeleton rows={5} cols={5} />
              ) : recentOrders.length === 0 ? (
                <EmptyState
                  title="No Recent Orders"
                  description="No orders have been recorded in the database yet."
                />
              ) : (
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell>Order #</TableHeaderCell>
                      <TableHeaderCell>Customer</TableHeaderCell>
                      <TableHeaderCell>Date</TableHeaderCell>
                      <TableHeaderCell>Status</TableHeaderCell>
                      <TableHeaderCell className="text-right">
                        Total
                      </TableHeaderCell>
                      <TableHeaderCell className="text-right">
                        Action
                      </TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {recentOrders.map((ord) => (
                      <TableRow key={ord.id}>
                        <TableCell className="font-semibold text-slate-900">
                          {ord.orderNumber}
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium text-slate-900 leading-none">
                              {ord.customer?.name || "Customer"}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {ord.customer?.email}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">
                          {formatDateTime(ord.createdAt)}
                        </TableCell>
                        <TableCell>
                          <OrderStatusBadge status={ord.status} />
                        </TableCell>
                        <TableCell className="text-right font-medium text-slate-900">
                          {formatCurrency(ord.totalAmount, ord.currency)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link
                            href={`/orders?id=${ord.id}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                          >
                            <EyeIcon size={14} />
                            <span>Details</span>
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
