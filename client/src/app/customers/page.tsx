"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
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
import { OrderStatusBadge } from "@/components/ui/Badge";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Pagination } from "@/components/ui/Pagination";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import {
  SearchIcon,
  PlusIcon,
  EyeIcon,
  RefreshIcon,
} from "@/components/icons";
import {
  api,
  type Customer,
  type Pagination as PaginationType,
} from "@/lib/api";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import { useToast } from "@/context/ToastContext";

export default function CustomersPage() {
  const { success, error: toastError } = useToast();

  const [customers, setCustomers] = useState<Customer[]>([]);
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
  const [page, setPage] = useState(1);

  // Details Modal
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null
  );

  // Add Customer Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addName, setAddName] = useState("");
  const [addEmail, setAddEmail] = useState("");
  const [addPhone, setAddPhone] = useState("");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [savingCustomer, setSavingCustomer] = useState(false);

  const loadCustomers = useCallback(
    (showSkeleton = false) => {
      if (showSkeleton) setLoading(true);
      setError(null);
      return api.customers
        .list({
          page,
          limit: 10,
          search: search.trim() || undefined,
        })
        .then((res) => {
          setCustomers(res.customers);
          setPagination(res.pagination);
        })
        .catch((err) => {
          setError(
            err instanceof Error ? err.message : "Failed to load customers"
          );
        })
        .finally(() => {
          setLoading(false);
        });
    },
    [page, search]
  );

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const handleOpenDetails = async (id: string) => {
    try {
      const cust = await api.customers.get(id);
      setSelectedCustomer(cust);
    } catch (err) {
      toastError(
        err instanceof Error ? err.message : "Failed to load customer details",
        "Error"
      );
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!addName.trim() || addName.trim().length < 2) {
      errs.name = "Customer name must be at least 2 characters";
    }
    if (!addEmail.trim() || !addEmail.includes("@")) {
      errs.email = "Please provide a valid email address";
    }

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setSavingCustomer(true);
    try {
      await api.customers.create({
        name: addName.trim(),
        email: addEmail.trim(),
        phone: addPhone.trim() || undefined,
      });
      success(`Customer "${addName}" added successfully`, "Customer Added");
      setIsAddOpen(false);
      setAddName("");
      setAddEmail("");
      setAddPhone("");
      setFormErrors({});
      loadCustomers(true);
    } catch (err) {
      toastError(
        err instanceof Error ? err.message : "Failed to create customer",
        "Action Failed"
      );
    } finally {
      setSavingCustomer(false);
    }
  };

  return (
    <AppLayout
      title="Customer Directory"
      description="View registered accounts, contact details, and customer order history."
      actions={
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => loadCustomers(true)}
            loading={loading}
            icon={<RefreshIcon size={14} />}
          >
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsAddOpen(true)}
            icon={<PlusIcon size={14} />}
          >
            Add Customer
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Search Bar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs">
          <Input
            placeholder="Search by customer name, email address, or phone..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            icon={<SearchIcon size={16} />}
          />
        </div>

        {/* Customer Table */}
        <Card className="p-0 overflow-hidden">
          {error ? (
            <div className="p-6">
              <ErrorState message={error} onRetry={() => loadCustomers(true)} />
            </div>
          ) : loading && customers.length === 0 ? (
            <TableSkeleton rows={8} cols={5} />
          ) : customers.length === 0 ? (
            <EmptyState
              title="No Customers Found"
              description={
                search
                  ? "No customers match your search criteria."
                  : "No customers have been registered in the system yet."
              }
              actionLabel={search ? "Clear Search" : "Add Customer"}
              onAction={
                search
                  ? () => {
                      setSearch("");
                      setPage(1);
                    }
                  : () => setIsAddOpen(true)
              }
            />
          ) : (
            <>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Customer</TableHeaderCell>
                    <TableHeaderCell>Email</TableHeaderCell>
                    <TableHeaderCell>Phone</TableHeaderCell>
                    <TableHeaderCell>Registered On</TableHeaderCell>
                    <TableHeaderCell className="text-right">
                      Action
                    </TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {customers.map((cust) => (
                    <TableRow
                      key={cust.id}
                      onClick={() => handleOpenDetails(cust.id)}
                    >
                      <TableCell className="font-semibold text-slate-900">
                        {cust.name}
                      </TableCell>
                      <TableCell className="text-slate-600">
                        {cust.email}
                      </TableCell>
                      <TableCell className="text-slate-500">
                        {cust.phone || "—"}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {formatDate(cust.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenDetails(cust.id);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                        >
                          <EyeIcon size={14} />
                          <span>View Details</span>
                        </button>
                      </TableCell>
                    </TableRow>
                  ))}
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

      {/* Customer Details Modal */}
      <Modal
        isOpen={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        title={selectedCustomer?.name || "Customer Details"}
        description={
          selectedCustomer
            ? `Member since ${formatDate(selectedCustomer.createdAt)}`
            : undefined
        }
        maxWidth="2xl"
      >
        {selectedCustomer && (
          <div className="space-y-6">
            {/* Contact details card */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-500 block mb-0.5">Email</span>
                <span className="font-medium text-slate-900">
                  {selectedCustomer.email}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block mb-0.5">Phone</span>
                <span className="font-medium text-slate-900">
                  {selectedCustomer.phone || "Not provided"}
                </span>
              </div>
            </div>

            {/* Associated Order History */}
            <div>
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Associated Orders (
                {selectedCustomer.orders?.length || 0})
              </h4>

              {selectedCustomer.orders && selectedCustomer.orders.length > 0 ? (
                <div className="border border-slate-200/80 rounded-xl overflow-hidden">
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableHeaderCell>Order #</TableHeaderCell>
                        <TableHeaderCell>Date</TableHeaderCell>
                        <TableHeaderCell>Status</TableHeaderCell>
                        <TableHeaderCell className="text-right">
                          Total
                        </TableHeaderCell>
                        <TableHeaderCell className="text-right">
                          View
                        </TableHeaderCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {selectedCustomer.orders.map((ord) => (
                        <TableRow key={ord.id}>
                          <TableCell className="font-semibold text-slate-900">
                            {ord.orderNumber}
                          </TableCell>
                          <TableCell className="text-xs text-slate-500">
                            {formatDateTime(ord.createdAt)}
                          </TableCell>
                          <TableCell>
                            <OrderStatusBadge status={ord.status} />
                          </TableCell>
                          <TableCell className="text-right font-medium text-slate-900">
                            {formatCurrency(ord.totalAmount, "INR")}
                          </TableCell>
                          <TableCell className="text-right">
                            <Link
                              href={`/orders?id=${ord.id}`}
                              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                            >
                              Inspect &rarr;
                            </Link>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="text-center py-8 bg-slate-50/50 rounded-xl border border-slate-200/60 text-xs text-slate-500">
                  No orders have been recorded for this customer yet.
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Add Customer Modal */}
      <Modal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Add New Customer"
        description="Register a new customer profile into the database"
        maxWidth="md"
      >
        <form onSubmit={handleAddSubmit} className="space-y-4">
          <Input
            label="Full Name"
            required
            value={addName}
            onChange={(e) => setAddName(e.target.value)}
            error={formErrors.name}
            placeholder="e.g. Aarav Sharma"
          />

          <Input
            label="Email Address"
            type="email"
            required
            value={addEmail}
            onChange={(e) => setAddEmail(e.target.value)}
            error={formErrors.email}
            placeholder="e.g. customer@example.com"
          />

          <Input
            label="Phone Number (Optional)"
            type="tel"
            value={addPhone}
            onChange={(e) => setAddPhone(e.target.value)}
            placeholder="e.g. +91 98765 43210"
          />

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsAddOpen(false)}
              disabled={savingCustomer}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={savingCustomer}
            >
              Register Customer
            </Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
