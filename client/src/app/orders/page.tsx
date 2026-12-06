"use client";

import React, { useEffect, useState, useCallback, useTransition } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/Card";
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from "@/components/ui/Table";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/Badge";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Pagination } from "@/components/ui/Pagination";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  SearchIcon,
  RefreshIcon,
  EyeIcon,
  PlusIcon,
  XIcon,
} from "@/components/icons";
import {
  api,
  type Order,
  type OrderStatus,
  type Customer,
  type Product,
  type PaymentMethod,
  type Pagination as PaginationType,
} from "@/lib/api";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import { useToast } from "@/context/ToastContext";

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

const NEXT_STAGE_LABELS: Record<string, string> = {
  CONFIRMED: "Confirm Order",
  PROCESSING: "Start Processing",
  SHIPPED: "Mark Shipped",
  DELIVERED: "Mark Delivered",
};

function OrdersContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { success, error: toastError } = useToast();
  const [, startTransition] = useTransition();

  const [orders, setOrders] = useState<Order[]>([]);
  const [pagination, setPagination] = useState<PaginationType>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [dateRange, setDateRange] = useState<"all" | "30d" | "7d">("all");
  const [page, setPage] = useState(1);

  // Selected Order for Details Modal
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Status Update & Cancellation State
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [statusNote, setStatusNote] = useState("");

  // Create Order Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [availableCustomers, setAvailableCustomers] = useState<Customer[]>([]);
  const [availableProducts, setAvailableProducts] = useState<Product[]>([]);
  const [loadingFormData, setLoadingFormData] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [orderItems, setOrderItems] = useState<
    Array<{ productId: string; quantity: number }>
  >([]);
  const [shippingAddress, setShippingAddress] = useState("");
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [createOrderError, setCreateOrderError] = useState<string | null>(null);

  // Record Payment Modal State
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("CREDIT_CARD");
  const [paymentRef, setPaymentRef] = useState("");
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const loadOrders = useCallback(
    (showSkeleton = false) => {
      if (showSkeleton) setLoading(true);
      setError(null);

      let startDate: string | undefined = undefined;
      const now = new Date();
      if (dateRange === "7d") {
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
      } else if (dateRange === "30d") {
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
      }

      return api.orders
        .list({
          page,
          limit: 10,
          search: search.trim() || undefined,
          status: statusFilter || undefined,
          startDate,
        })
        .then((res) => {
          setOrders(res.orders);
          setPagination(res.pagination);
        })
        .catch((err) => {
          setError(
            err instanceof Error ? err.message : "Failed to load orders from API"
          );
        })
        .finally(() => {
          setLoading(false);
        });
    },
    [page, search, statusFilter, dateRange]
  );

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleOpenDetails = useCallback(
    async (orderId: string) => {
      try {
        const ord = await api.orders.get(orderId);
        setSelectedOrder(ord);
      } catch (err) {
        toastError(
          err instanceof Error ? err.message : "Failed to load order details",
          "Error"
        );
      }
    },
    [toastError]
  );

  // Open order by query param if present
  useEffect(() => {
    const orderId = searchParams.get("id");
    if (orderId && (!selectedOrder || selectedOrder.id !== orderId)) {
      handleOpenDetails(orderId);
    }
  }, [searchParams, selectedOrder, handleOpenDetails]);

  const handleCloseDetails = () => {
    setSelectedOrder(null);
    setStatusNote("");
    if (searchParams.get("id")) {
      startTransition(() => {
        router.replace("/orders");
      });
    }
  };

  const handleTransitionStatus = async (
    orderId: string,
    targetStatus: OrderStatus
  ) => {
    setStatusUpdating(true);
    try {
      await api.orders.updateStatus(orderId, {
        status: targetStatus,
        note: statusNote.trim() || undefined,
      });
      success(`Order status updated to ${targetStatus}`, "Status Updated");
      await handleOpenDetails(orderId);
      setStatusNote("");
      loadOrders(true);
    } catch (err) {
      toastError(
        err instanceof Error ? err.message : "Failed to update order status",
        "Status Update Failed"
      );
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancellingOrder) return;
    setStatusUpdating(true);
    try {
      await api.orders.updateStatus(cancellingOrder.id, {
        status: "CANCELLED",
        note: statusNote.trim() || "Order cancelled by operations staff",
      });
      success(
        `Order ${cancellingOrder.orderNumber} has been cancelled and stock restored`,
        "Order Cancelled"
      );
      if (selectedOrder && selectedOrder.id === cancellingOrder.id) {
        await handleOpenDetails(cancellingOrder.id);
      }
      setCancellingOrder(null);
      setStatusNote("");
      loadOrders(true);
    } catch (err) {
      toastError(
        err instanceof Error ? err.message : "Failed to cancel order",
        "Cancellation Failed"
      );
    } finally {
      setStatusUpdating(false);
    }
  };

  // Open Create Order Modal & load Customers/Products
  const handleOpenCreateOrder = async () => {
    setCreateOrderError(null);
    setIsCreateOpen(true);
    setLoadingFormData(true);
    try {
      const [custRes, prodRes] = await Promise.all([
        api.customers.list({ limit: 100 }),
        api.products.list({ limit: 100, isActive: true }),
      ]);
      setAvailableCustomers(custRes.customers);
      setAvailableProducts(prodRes.products);
      if (custRes.customers.length > 0 && !selectedCustomerId) {
        setSelectedCustomerId(custRes.customers[0].id);
      }
      if (orderItems.length === 0 && prodRes.products.length > 0) {
        setOrderItems([{ productId: prodRes.products[0].id, quantity: 1 }]);
      }
      if (!shippingAddress) {
        setShippingAddress("123 Business Way, Mumbai 400001, Maharashtra");
      }
    } catch (err) {
      setCreateOrderError(
        err instanceof Error
          ? err.message
          : "Failed to load customers and products"
      );
    } finally {
      setLoadingFormData(false);
    }
  };

  const handleAddItemRow = () => {
    if (availableProducts.length === 0) return;
    setOrderItems((prev) => [
      ...prev,
      { productId: availableProducts[0].id, quantity: 1 },
    ]);
  };

  const handleRemoveItemRow = (index: number) => {
    setOrderItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (
    index: number,
    field: "productId" | "quantity",
    value: string | number
  ) => {
    setOrderItems((prev) => {
      const updated = [...prev];
      if (field === "productId") {
        updated[index].productId = String(value);
      } else {
        updated[index].quantity = Math.max(1, Number(value) || 1);
      }
      return updated;
    });
  };

  // Estimated Totals for Order Creation Preview
  const calculateEstimatedSubtotal = () => {
    return orderItems.reduce((acc, item) => {
      const prod = availableProducts.find((p) => p.id === item.productId);
      const price = prod ? Number(prod.price) : 0;
      return acc + price * item.quantity;
    }, 0);
  };

  const estSubtotal = calculateEstimatedSubtotal();
  const estTax = Math.round((estSubtotal * 0.18 + Number.EPSILON) * 100) / 100;
  const estShipping = estSubtotal >= 5000 ? 0 : estSubtotal > 0 ? 150 : 0;
  const estTotal = estSubtotal + estTax + estShipping;

  const handleSubmitCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId) {
      setCreateOrderError("Please select a customer profile");
      return;
    }
    if (orderItems.length === 0) {
      setCreateOrderError("Please add at least one line item");
      return;
    }
    if (!shippingAddress.trim() || shippingAddress.trim().length < 5) {
      setCreateOrderError("Shipping address must be at least 5 characters");
      return;
    }

    setIsSubmittingOrder(true);
    setCreateOrderError(null);

    try {
      const newOrder = await api.orders.create({
        customerId: selectedCustomerId,
        items: orderItems,
        shippingAddress: shippingAddress.trim(),
        currency: "INR",
      });
      success(
        `Order ${newOrder.orderNumber} created successfully! Inventory decremented.`,
        "Order Created"
      );
      setIsCreateOpen(false);
      // Reset form
      setOrderItems([]);
      loadOrders(true);
      // Automatically open newly created order details
      handleOpenDetails(newOrder.id);
    } catch (err) {
      setCreateOrderError(
        err instanceof Error ? err.message : "Failed to create order"
      );
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  // Record Payment Modal Trigger & Submit
  const handleOpenRecordPayment = (order: Order) => {
    setPaymentAmount(String(order.totalAmount));
    setPaymentMethod("CREDIT_CARD");
    setPaymentRef(`TXN-${Date.now().toString().slice(-6)}`);
    setPaymentError(null);
    setIsRecordPaymentOpen(true);
  };

  const handleSubmitRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;

    const numAmount = Number(paymentAmount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setPaymentError("Payment amount must be greater than 0");
      return;
    }

    setIsSubmittingPayment(true);
    setPaymentError(null);

    try {
      await api.orders.recordPayment(selectedOrder.id, {
        amount: numAmount,
        method: paymentMethod,
        status: "COMPLETED",
        transactionReference: paymentRef.trim() || undefined,
      });
      success(
        `Payment of ${formatCurrency(numAmount, selectedOrder.currency)} recorded successfully`,
        "Payment Recorded"
      );
      setIsRecordPaymentOpen(false);
      // Refresh current order details and list
      handleOpenDetails(selectedOrder.id);
      loadOrders();
    } catch (err) {
      setPaymentError(
        err instanceof Error ? err.message : "Failed to record payment"
      );
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  const getPrimaryPaymentStatus = (order: Order) => {
    if (!order.payments || order.payments.length === 0) return "PENDING";
    const completed = order.payments.find((p) => p.status === "COMPLETED");
    if (completed) return "COMPLETED";
    return order.payments[0].status;
  };

  return (
    <AppLayout
      title="Orders Management"
      description="Track, fulfill, and manage customer orders across all lifecycle states."
      actions={
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => loadOrders(true)}
            loading={loading}
            icon={<RefreshIcon size={14} />}
          >
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenCreateOrder}
            icon={<PlusIcon size={14} />}
          >
            Create Order
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Filter & Search Bar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs flex flex-col md:flex-row items-center gap-3">
          <div className="w-full md:flex-1">
            <Input
              placeholder="Search by order number or customer name..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              icon={<SearchIcon size={16} />}
            />
          </div>

          {/* Date range filter buttons */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 shrink-0 self-stretch md:self-auto justify-center">
            <button
              type="button"
              onClick={() => {
                setDateRange("all");
                setPage(1);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                dateRange === "all"
                  ? "bg-white text-slate-900 font-semibold shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              All Time
            </button>
            <button
              type="button"
              onClick={() => {
                setDateRange("30d");
                setPage(1);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                dateRange === "30d"
                  ? "bg-white text-slate-900 font-semibold shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Last 30 Days
            </button>
            <button
              type="button"
              onClick={() => {
                setDateRange("7d");
                setPage(1);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                dateRange === "7d"
                  ? "bg-white text-slate-900 font-semibold shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Last 7 Days
            </button>
          </div>

          <div className="w-full md:w-44">
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PROCESSING">Processing</option>
              <option value="SHIPPED">Shipped</option>
              <option value="DELIVERED">Delivered</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>
          </div>
        </div>

        {/* Orders Table Card */}
        <Card className="p-0 overflow-hidden">
          {error ? (
            <div className="p-6">
              <ErrorState message={error} onRetry={() => loadOrders(true)} />
            </div>
          ) : loading && orders.length === 0 ? (
            <TableSkeleton rows={8} cols={6} />
          ) : orders.length === 0 ? (
            <EmptyState
              title="No Orders Found"
              description={
                search || statusFilter || dateRange !== "all"
                  ? "No orders match your filter criteria. Try adjusting your search query or date range."
                  : "No orders have been recorded in the database yet."
              }
              actionLabel={
                search || statusFilter || dateRange !== "all"
                  ? "Clear Filters"
                  : "Create Order"
              }
              onAction={
                search || statusFilter || dateRange !== "all"
                  ? () => {
                      setSearch("");
                      setStatusFilter("");
                      setDateRange("all");
                      setPage(1);
                    }
                  : handleOpenCreateOrder
              }
            />
          ) : (
            <>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Order #</TableHeaderCell>
                    <TableHeaderCell>Customer</TableHeaderCell>
                    <TableHeaderCell>Date</TableHeaderCell>
                    <TableHeaderCell>Payment</TableHeaderCell>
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
                  {orders.map((ord) => {
                    const paymentStatus = getPrimaryPaymentStatus(ord);

                    return (
                      <TableRow
                        key={ord.id}
                        onClick={() => handleOpenDetails(ord.id)}
                      >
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
                          {formatDate(ord.createdAt)}
                        </TableCell>
                        <TableCell>
                          <PaymentStatusBadge status={paymentStatus} />
                        </TableCell>
                        <TableCell>
                          <OrderStatusBadge status={ord.status} />
                        </TableCell>
                        <TableCell className="text-right font-medium text-slate-900">
                          {formatCurrency(ord.totalAmount, ord.currency)}
                        </TableCell>
                        <TableCell className="text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenDetails(ord.id);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                          >
                            <EyeIcon size={14} />
                            <span>View</span>
                          </button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                limit={pagination.limit}
                onPageChange={(p) => setPage(p)}
              />
            </>
          )}
        </Card>
      </div>

      {/* Order Details Modal */}
      <Modal
        isOpen={Boolean(selectedOrder)}
        onClose={handleCloseDetails}
        title={
          selectedOrder
            ? `Order ${selectedOrder.orderNumber}`
            : "Order Details"
        }
        description={
          selectedOrder
            ? `Placed on ${formatDateTime(selectedOrder.createdAt)}`
            : undefined
        }
        maxWidth="3xl"
      >
        {selectedOrder && (
          <div className="space-y-6">
            {/* Status & Badges Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200/70">
              <div className="flex items-center gap-3">
                <div>
                  <span className="text-xs text-slate-500 block mb-1">
                    Order Status
                  </span>
                  <OrderStatusBadge status={selectedOrder.status} />
                </div>
                <div className="pl-3 border-l border-slate-200">
                  <span className="text-xs text-slate-500 block mb-1">
                    Payment Status
                  </span>
                  <PaymentStatusBadge
                    status={getPrimaryPaymentStatus(selectedOrder)}
                  />
                </div>
              </div>

              {/* Status Transition Controls */}
              <div className="flex flex-wrap items-center gap-2">
                {ALLOWED_TRANSITIONS[selectedOrder.status]?.length > 0 ? (
                  <>
                    {ALLOWED_TRANSITIONS[selectedOrder.status]
                      .filter((st) => st !== "CANCELLED")
                      .map((nextSt) => (
                        <Button
                          key={nextSt}
                          size="sm"
                          variant="primary"
                          loading={statusUpdating}
                          onClick={() =>
                            handleTransitionStatus(selectedOrder.id, nextSt)
                          }
                        >
                          {NEXT_STAGE_LABELS[nextSt] || `Move to ${nextSt}`}
                        </Button>
                      ))}

                    {/* Record Payment Button if payment is not completed */}
                    {getPrimaryPaymentStatus(selectedOrder) !==
                      "COMPLETED" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleOpenRecordPayment(selectedOrder)}
                      >
                        Record Payment
                      </Button>
                    )}

                    {/* Cancel action if allowed */}
                    {ALLOWED_TRANSITIONS[selectedOrder.status].includes(
                      "CANCELLED"
                    ) && (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={statusUpdating}
                        onClick={() => setCancellingOrder(selectedOrder)}
                      >
                        Cancel Order
                      </Button>
                    )}
                  </>
                ) : (
                  <span className="text-xs text-slate-500 italic bg-slate-100 px-3 py-1.5 rounded-md">
                    Terminal State ({selectedOrder.status})
                  </span>
                )}
              </div>
            </div>

            {/* Customer & Shipping Information */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 bg-white rounded-xl border border-slate-200/80">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Customer Details
                </h4>
                <p className="font-semibold text-sm text-slate-900">
                  {selectedOrder.customer?.name}
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  Email: {selectedOrder.customer?.email}
                </p>
                {selectedOrder.customer?.phone && (
                  <p className="text-xs text-slate-600 mt-0.5">
                    Phone: {selectedOrder.customer.phone}
                  </p>
                )}
              </div>

              <div className="p-4 bg-white rounded-xl border border-slate-200/80">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Shipping Destination
                </h4>
                <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                  {selectedOrder.shippingAddress}
                </p>
              </div>
            </div>

            {/* Line Items Table */}
            <div>
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Order Items ({selectedOrder.items?.length || 0})
              </h4>
              <div className="border border-slate-200/80 rounded-xl overflow-hidden">
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell>Item</TableHeaderCell>
                      <TableHeaderCell>SKU</TableHeaderCell>
                      <TableHeaderCell className="text-center">
                        Qty
                      </TableHeaderCell>
                      <TableHeaderCell className="text-right">
                        Price Snapshot
                      </TableHeaderCell>
                      <TableHeaderCell className="text-right">
                        Line Total
                      </TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {selectedOrder.items?.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium text-slate-900">
                          {item.product?.name || "Product"}
                        </TableCell>
                        <TableCell className="text-xs font-mono text-slate-500">
                          {item.product?.sku || "—"}
                        </TableCell>
                        <TableCell className="text-center font-medium">
                          {item.quantity}
                        </TableCell>
                        <TableCell className="text-right text-xs text-slate-600">
                          {formatCurrency(
                            item.unitPrice,
                            selectedOrder.currency
                          )}
                        </TableCell>
                        <TableCell className="text-right font-medium text-slate-900">
                          {formatCurrency(
                            item.lineTotal,
                            selectedOrder.currency
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Pricing Summary */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>
                  {formatCurrency(
                    selectedOrder.subtotal,
                    selectedOrder.currency
                  )}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Tax (18% GST)</span>
                <span>
                  {formatCurrency(selectedOrder.tax, selectedOrder.currency)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Shipping Fee</span>
                <span>
                  {formatCurrency(
                    selectedOrder.shippingFee,
                    selectedOrder.currency
                  )}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-sm text-slate-900">
                <span>Total Amount (Persisted)</span>
                <span>
                  {formatCurrency(
                    selectedOrder.totalAmount,
                    selectedOrder.currency
                  )}
                </span>
              </div>
            </div>

            {/* Payments List */}
            {selectedOrder.payments && selectedOrder.payments.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Recorded Payments
                </h4>
                <div className="space-y-2">
                  {selectedOrder.payments.map((p) => (
                    <div
                      key={p.id}
                      className="p-3 bg-white rounded-lg border border-slate-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900 mr-2">
                          {p.method.replace(/_/g, " ")}
                        </span>
                        {p.transactionReference && (
                          <span className="text-slate-500 font-mono">
                            Ref: {p.transactionReference}
                          </span>
                        )}
                        <span className="text-slate-400 block sm:inline sm:ml-2">
                          {formatDateTime(p.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <PaymentStatusBadge status={p.status} />
                        <span className="font-semibold text-slate-900">
                          {formatCurrency(p.amount, selectedOrder.currency)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Order Status History Timeline */}
            {selectedOrder.statusHistory &&
              selectedOrder.statusHistory.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Audit Status History
                  </h4>
                  <div className="border border-slate-200/80 rounded-xl p-4 bg-white space-y-3">
                    {selectedOrder.statusHistory.map((hist) => (
                      <div
                        key={hist.id}
                        className="flex items-start gap-3 text-xs"
                      >
                        <div className="h-2 w-2 rounded-full bg-indigo-600 mt-1.5 shrink-0" />
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-900">
                              {hist.previousStatus
                                ? `${hist.previousStatus} → ${hist.newStatus}`
                                : `Created as ${hist.newStatus}`}
                            </span>
                            <span className="text-slate-400">
                              {formatDateTime(hist.createdAt)}
                            </span>
                          </div>
                          {hist.changedBy && (
                            <p className="text-slate-500 mt-0.5">
                              Updated by: {hist.changedBy.name} (
                              {hist.changedBy.role})
                            </p>
                          )}
                          {hist.note && (
                            <p className="text-slate-600 italic mt-0.5 bg-slate-50 p-2 rounded-md border border-slate-100">
                              &ldquo;{hist.note}&rdquo;
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </div>
        )}
      </Modal>

      {/* Create Order Modal */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Create Customer Order"
        description="Place a new order on behalf of an existing customer"
        maxWidth="2xl"
      >
        {loadingFormData ? (
          <div className="py-8 text-center text-xs text-slate-500">
            Loading customer profiles and product inventory...
          </div>
        ) : (
          <form onSubmit={handleSubmitCreateOrder} className="space-y-4">
            {createOrderError && (
              <div
                role="alert"
                className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs"
              >
                <div className="font-semibold uppercase tracking-wider mb-0.5">
                  Order Creation Error
                </div>
                <div>{createOrderError}</div>
              </div>
            )}

            {/* Customer Select */}
            <div>
              <Select
                label="Customer Profile"
                required
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
              >
                {availableCustomers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.email})
                  </option>
                ))}
              </Select>
            </div>

            {/* Order Items Section */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Order Items ({orderItems.length})
                </label>
                <button
                  type="button"
                  onClick={handleAddItemRow}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                >
                  <PlusIcon size={13} />
                  <span>Add Line Item</span>
                </button>
              </div>

              <div className="space-y-2 border border-slate-200 rounded-xl p-3 bg-slate-50/50">
                {orderItems.map((item, idx) => {
                  const selProd = availableProducts.find(
                    (p) => p.id === item.productId
                  );

                  return (
                    <div
                      key={idx}
                      className="flex items-center gap-2 bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs"
                    >
                      <div className="flex-1 min-w-0">
                        <select
                          className="w-full text-xs rounded-md border border-slate-300 py-1.5 px-2 text-slate-900 bg-white"
                          value={item.productId}
                          onChange={(e) =>
                            handleItemChange(idx, "productId", e.target.value)
                          }
                        >
                          {availableProducts.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} — {formatCurrency(p.price)} (Stock:{" "}
                              {p.stockQuantity})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="w-24 shrink-0">
                        <input
                          type="number"
                          min={1}
                          max={selProd?.stockQuantity || 999}
                          className="w-full text-xs rounded-md border border-slate-300 py-1.5 px-2 text-center text-slate-900 bg-white"
                          value={item.quantity}
                          onChange={(e) =>
                            handleItemChange(idx, "quantity", e.target.value)
                          }
                          placeholder="Qty"
                        />
                      </div>

                      {orderItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItemRow(idx)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md"
                          title="Remove item"
                        >
                          <XIcon size={14} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Shipping Address */}
            <div>
              <label
                htmlFor="shipping-address-input"
                className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1"
              >
                Shipping Address
              </label>
              <textarea
                id="shipping-address-input"
                rows={2}
                required
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5 text-slate-900 placeholder-slate-400"
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Full delivery street address, city, pin code..."
              />
            </div>

            {/* Estimated Order Calculation Summary */}
            <div className="p-3 bg-slate-100/70 rounded-lg space-y-1 text-xs text-slate-700">
              <div className="flex justify-between">
                <span>Estimated Subtotal:</span>
                <span className="font-semibold">{formatCurrency(estSubtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Estimated GST (18%):</span>
                <span>{formatCurrency(estTax)}</span>
              </div>
              <div className="flex justify-between">
                <span>Shipping Fee:</span>
                <span>
                  {estShipping === 0 ? "FREE (Orders ≥ ₹5,000)" : formatCurrency(estShipping)}
                </span>
              </div>
              <div className="pt-1 border-t border-slate-200 flex justify-between font-bold text-slate-900">
                <span>Estimated Total:</span>
                <span>{formatCurrency(estTotal)}</span>
              </div>
              <p className="text-[11px] text-slate-500 italic pt-1">
                Note: Exact pricing snapshots and inventory deductions are computed authoritatively by the server.
              </p>
            </div>

            {/* Actions */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setIsCreateOpen(false)}
                disabled={isSubmittingOrder}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={isSubmittingOrder}
              >
                Create Order & Decrement Stock
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        isOpen={isRecordPaymentOpen}
        onClose={() => setIsRecordPaymentOpen(false)}
        title="Record Order Payment"
        description={
          selectedOrder
            ? `Register payment for order ${selectedOrder.orderNumber}`
            : undefined
        }
        maxWidth="md"
      >
        <form onSubmit={handleSubmitRecordPayment} className="space-y-4">
          {paymentError && (
            <div
              role="alert"
              className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs"
            >
              {paymentError}
            </div>
          )}

          <Input
            label="Payment Amount (INR ₹)"
            type="number"
            step="0.01"
            min="0.01"
            required
            value={paymentAmount}
            onChange={(e) => setPaymentAmount(e.target.value)}
          />

          <Select
            label="Payment Method"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
          >
            <option value="CREDIT_CARD">Credit Card</option>
            <option value="DEBIT_CARD">Debit Card</option>
            <option value="UPI">UPI</option>
            <option value="NET_BANKING">Net Banking</option>
            <option value="CASH_ON_DELIVERY">Cash on Delivery</option>
          </Select>

          <Input
            label="Transaction Reference / Note"
            value={paymentRef}
            onChange={(e) => setPaymentRef(e.target.value)}
            placeholder="e.g. UPI-TXN-12345"
          />

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsRecordPaymentOpen(false)}
              disabled={isSubmittingPayment}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={isSubmittingPayment}
            >
              Record Payment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Destructive Action Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(cancellingOrder)}
        onClose={() => setCancellingOrder(null)}
        onConfirm={handleConfirmCancel}
        title={`Cancel Order ${cancellingOrder?.orderNumber}`}
        message="Are you sure you want to cancel this order? This action will set the order status to CANCELLED and restore all reserved item stock quantities back into available inventory."
        confirmText="Cancel Order & Restore Stock"
        cancelText="Keep Order"
        variant="danger"
        loading={statusUpdating}
      />
    </AppLayout>
  );
}

export default function OrdersPage() {
  return (
    <React.Suspense
      fallback={
        <AppLayout
          title="Orders Management"
          description="Loading customer orders..."
        >
          <div className="space-y-4">
            <div className="h-14 bg-white rounded-xl border border-slate-200 animate-pulse" />
            <TableSkeleton rows={8} cols={6} />
          </div>
        </AppLayout>
      }
    >
      <OrdersContent />
    </React.Suspense>
  );
}
