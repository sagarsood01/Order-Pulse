import React from "react";
import type { OrderStatus, PaymentStatus } from "@/lib/api";

type BadgeVariant =
  | "slate"
  | "indigo"
  | "emerald"
  | "amber"
  | "rose"
  | "blue"
  | "purple";

interface BadgeProps {
  children?: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

export function Badge({ children, variant = "slate", className = "" }: BadgeProps) {
  const variantStyles: Record<BadgeVariant, string> = {
    slate: "bg-slate-100 text-slate-700 border-slate-200",
    indigo: "bg-indigo-50 text-indigo-700 border-indigo-200",
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
    amber: "bg-amber-50 text-amber-700 border-amber-200",
    rose: "bg-rose-50 text-rose-700 border-rose-200",
    blue: "bg-blue-50 text-blue-700 border-blue-200",
    purple: "bg-purple-50 text-purple-700 border-purple-200",
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${variantStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const map: Record<OrderStatus, { label: string; variant: BadgeVariant }> = {
    PENDING: { label: "Pending", variant: "amber" },
    CONFIRMED: { label: "Confirmed", variant: "blue" },
    PROCESSING: { label: "Processing", variant: "purple" },
    SHIPPED: { label: "Shipped", variant: "indigo" },
    DELIVERED: { label: "Delivered", variant: "emerald" },
    CANCELLED: { label: "Cancelled", variant: "rose" },
  };

  const item = map[status] || { label: status, variant: "slate" };

  return <Badge variant={item.variant}>{item.label}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const map: Record<PaymentStatus, { label: string; variant: BadgeVariant }> = {
    PENDING: { label: "Unpaid", variant: "amber" },
    COMPLETED: { label: "Paid", variant: "emerald" },
    FAILED: { label: "Failed", variant: "rose" },
    REFUNDED: { label: "Refunded", variant: "slate" },
  };

  const item = map[status] || { label: status, variant: "slate" };

  return <Badge variant={item.variant}>{item.label}</Badge>;
}

export function ActiveBadge({ isActive }: { isActive: boolean }) {
  return isActive ? (
    <Badge variant="emerald">Active</Badge>
  ) : (
    <Badge variant="rose">Inactive</Badge>
  );
}
