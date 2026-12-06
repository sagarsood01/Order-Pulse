"use client";

import React, { useEffect, useState, useCallback } from "react";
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
import { ActiveBadge } from "@/components/ui/Badge";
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
  PlusIcon,
  EditIcon,
  BanIcon,
  CheckIcon,
  RefreshIcon,
} from "@/components/icons";
import {
  api,
  type Product,
  type Pagination as PaginationType,
} from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useToast } from "@/context/ToastContext";

interface ProductFormData {
  name: string;
  sku: string;
  description: string;
  price: string;
  stockQuantity: string;
  isActive: boolean;
}

const initialFormData: ProductFormData = {
  name: "",
  sku: "",
  description: "",
  price: "",
  stockQuantity: "",
  isActive: true,
};

export default function ProductsPage() {
  const { success, error: toastError } = useToast();

  const [products, setProducts] = useState<Product[]>([]);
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
  const [page, setPage] = useState(1);

  // Add/Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState<ProductFormData>(initialFormData);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // Deactivation confirmation
  const [deactivatingProduct, setDeactivatingProduct] =
    useState<Product | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Quick Stock Adjustment
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);
  const [stockAdjustmentVal, setStockAdjustmentVal] = useState("");
  const [stockAdjustError, setStockAdjustError] = useState<string | null>(null);
  const [isAdjustingStock, setIsAdjustingStock] = useState(false);

  const loadProducts = useCallback(
    (showSkeleton = false) => {
      if (showSkeleton) setLoading(true);
      setError(null);
      let activeParam: boolean | undefined = undefined;
      if (statusFilter === "active") activeParam = true;
      if (statusFilter === "inactive") activeParam = false;

      return api.products
        .list({
          page,
          limit: 10,
          search: search.trim() || undefined,
          isActive: activeParam,
        })
        .then((res) => {
          setProducts(res.products);
          setPagination(res.pagination);
        })
        .catch((err) => {
          setError(
            err instanceof Error ? err.message : "Failed to load products"
          );
        })
        .finally(() => {
          setLoading(false);
        });
    },
    [page, search, statusFilter]
  );

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setFormData(initialFormData);
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleOpenEdit = (prod: Product) => {
    setEditingProduct(prod);
    setFormData({
      name: prod.name,
      sku: prod.sku,
      description: prod.description || "",
      price: String(prod.price),
      stockQuantity: String(prod.stockQuantity),
      isActive: prod.isActive,
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};
    if (!formData.name.trim() || formData.name.trim().length < 2) {
      errs.name = "Product name must be at least 2 characters";
    }
    if (!formData.sku.trim() || formData.sku.trim().length < 2) {
      errs.sku = "SKU must be at least 2 characters";
    }
    const numPrice = Number(formData.price);
    if (isNaN(numPrice) || numPrice <= 0) {
      errs.price = "Price must be a positive number greater than 0";
    }
    const numStock = Number(formData.stockQuantity);
    if (isNaN(numStock) || numStock < 0 || !Number.isInteger(numStock)) {
      errs.stockQuantity = "Stock quantity must be a non-negative integer";
    }

    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSaving(true);
    try {
      if (editingProduct) {
        await api.products.update(editingProduct.id, {
          name: formData.name.trim(),
          sku: formData.sku.trim().toUpperCase(),
          description: formData.description.trim() || undefined,
          price: Number(formData.price),
          stockQuantity: Number(formData.stockQuantity),
          isActive: formData.isActive,
        });
        success(`Product "${formData.name}" updated successfully`, "Product Updated");
      } else {
        await api.products.create({
          name: formData.name.trim(),
          sku: formData.sku.trim().toUpperCase(),
          description: formData.description.trim() || undefined,
          price: Number(formData.price),
          stockQuantity: Number(formData.stockQuantity),
          isActive: formData.isActive,
        });
        success(`Product "${formData.name}" created successfully`, "Product Created");
      }
      setIsModalOpen(false);
      loadProducts(true);
    } catch (err) {
      toastError(
        err instanceof Error ? err.message : "Failed to save product",
        "Save Failed"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async () => {
    if (!deactivatingProduct) return;
    setActionLoading(true);
    try {
      await api.products.deactivate(deactivatingProduct.id);
      success(
        `Product "${deactivatingProduct.name}" deactivated`,
        "Product Deactivated"
      );
      setDeactivatingProduct(null);
      loadProducts(true);
    } catch (err) {
      toastError(
        err instanceof Error ? err.message : "Failed to deactivate product",
        "Action Failed"
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleReactivate = async (prod: Product) => {
    setActionLoading(true);
    try {
      await api.products.update(prod.id, { isActive: true });
      success(`Product "${prod.name}" reactivated`, "Product Reactivated");
      loadProducts(true);
    } catch (err) {
      toastError(
        err instanceof Error ? err.message : "Failed to reactivate product",
        "Action Failed"
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenStockAdjust = (prod: Product) => {
    setAdjustingProduct(prod);
    setStockAdjustmentVal(String(prod.stockQuantity));
    setStockAdjustError(null);
  };

  const handleSubmitStockAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingProduct) return;
    const num = Number(stockAdjustmentVal);
    if (isNaN(num) || num < 0 || !Number.isInteger(num)) {
      setStockAdjustError("Stock quantity must be a non-negative integer (≥ 0)");
      return;
    }

    setIsAdjustingStock(true);
    setStockAdjustError(null);
    try {
      await api.products.update(adjustingProduct.id, {
        stockQuantity: num,
      });
      success(
        `Stock for "${adjustingProduct.name}" updated to ${num} units`,
        "Stock Updated"
      );
      setAdjustingProduct(null);
      loadProducts(true);
    } catch (err) {
      setStockAdjustError(
        err instanceof Error ? err.message : "Failed to update stock quantity"
      );
    } finally {
      setIsAdjustingStock(false);
    }
  };

  return (
    <AppLayout
      title="Product Catalog"
      description="Manage catalog inventory, SKU specifications, stock balances, and pricing."
      actions={
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => loadProducts(true)}
            loading={loading}
            icon={<RefreshIcon size={14} />}
          >
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenAdd}
            icon={<PlusIcon size={14} />}
          >
            Add Product
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Search & Filters */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs flex flex-col sm:flex-row items-center gap-3">
          <div className="w-full sm:flex-1">
            <Input
              placeholder="Search by product name or SKU..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              icon={<SearchIcon size={16} />}
            />
          </div>

          <div className="w-full sm:w-44">
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </Select>
          </div>
        </div>

        {/* Product Table */}
        <Card className="p-0 overflow-hidden">
          {error ? (
            <div className="p-6">
              <ErrorState message={error} onRetry={() => loadProducts(true)} />
            </div>
          ) : loading && products.length === 0 ? (
            <TableSkeleton rows={8} cols={6} />
          ) : products.length === 0 ? (
            <EmptyState
              title="No Products Found"
              description={
                search || statusFilter
                  ? "No products match your current search and filter settings."
                  : "No products exist in your catalog yet. Click 'Add Product' to get started."
              }
              actionLabel={
                search || statusFilter ? "Clear Filters" : "Add Product"
              }
              onAction={
                search || statusFilter
                  ? () => {
                      setSearch("");
                      setStatusFilter("");
                      setPage(1);
                    }
                  : handleOpenAdd
              }
            />
          ) : (
            <>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Product</TableHeaderCell>
                    <TableHeaderCell>SKU</TableHeaderCell>
                    <TableHeaderCell className="text-right">
                      Price
                    </TableHeaderCell>
                    <TableHeaderCell className="text-center">
                      Stock
                    </TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell>Updated</TableHeaderCell>
                    <TableHeaderCell className="text-right">
                      Actions
                    </TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {products.map((prod) => (
                    <TableRow key={prod.id}>
                      <TableCell>
                        <div>
                          <p className="font-semibold text-slate-900 leading-tight">
                            {prod.name}
                          </p>
                          {prod.description && (
                            <p className="text-xs text-slate-500 line-clamp-1 mt-0.5 max-w-xs">
                              {prod.description}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-600">
                        {prod.sku}
                      </TableCell>
                      <TableCell className="text-right font-medium text-slate-900">
                        {formatCurrency(prod.price, "INR")}
                      </TableCell>
                      <TableCell className="text-center">
                        <button
                          type="button"
                          onClick={() => handleOpenStockAdjust(prod)}
                          title="Click to adjust stock"
                          className={`inline-block px-2.5 py-1 rounded-md text-xs font-semibold transition-all hover:scale-105 ${
                            prod.stockQuantity > 10
                              ? "bg-slate-100 text-slate-800 hover:bg-slate-200"
                              : prod.stockQuantity > 0
                              ? "bg-amber-100 text-amber-800 hover:bg-amber-200"
                              : "bg-rose-100 text-rose-800 hover:bg-rose-200"
                          }`}
                        >
                          {prod.stockQuantity}
                        </button>
                      </TableCell>
                      <TableCell>
                        <ActiveBadge isActive={prod.isActive} />
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {formatDate(prod.updatedAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(prod)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                            title="Edit product"
                            aria-label={`Edit ${prod.name}`}
                          >
                            <EditIcon size={15} />
                          </button>

                          {prod.isActive ? (
                            <button
                              type="button"
                              onClick={() => setDeactivatingProduct(prod)}
                              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                              title="Deactivate product"
                              aria-label={`Deactivate ${prod.name}`}
                            >
                              <BanIcon size={15} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleReactivate(prod)}
                              className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors"
                              title="Reactivate product"
                              aria-label={`Reactivate ${prod.name}`}
                            >
                              <CheckIcon size={15} />
                            </button>
                          )}
                        </div>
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

      {/* Add / Edit Product Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingProduct ? "Edit Product" : "Create New Product"}
        description={
          editingProduct
            ? `Updating SKU: ${editingProduct.sku}`
            : "Add a new product item into inventory catalog"
        }
        maxWidth="lg"
      >
        <form onSubmit={handleSubmitForm} className="space-y-4">
          <Input
            label="Product Name"
            required
            value={formData.name}
            onChange={(e) =>
              setFormData({ ...formData, name: e.target.value })
            }
            error={formErrors.name}
            placeholder="e.g. Mechanical Wireless Keyboard"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="SKU Code"
              required
              value={formData.sku}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  sku: e.target.value.toUpperCase(),
                })
              }
              error={formErrors.sku}
              placeholder="e.g. TECH-KEY-001"
              helperText="Unique uppercase product identifier"
            />

            <Input
              label="Price (INR ₹)"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={formData.price}
              onChange={(e) =>
                setFormData({ ...formData, price: e.target.value })
              }
              error={formErrors.price}
              placeholder="e.g. 4999.00"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Stock Quantity"
              type="number"
              step="1"
              min="0"
              required
              value={formData.stockQuantity}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  stockQuantity: e.target.value,
                })
              }
              error={formErrors.stockQuantity}
              placeholder="e.g. 50"
            />

            <Select
              label="Status"
              value={formData.isActive ? "true" : "false"}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  isActive: e.target.value === "true",
                })
              }
            >
              <option value="true">Active (Orderable)</option>
              <option value="false">Inactive (Hidden)</option>
            </Select>
          </div>

          <div>
            <label
              htmlFor="product-description"
              className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Description (Optional)
            </label>
            <textarea
              id="product-description"
              rows={3}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 shadow-xs focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              placeholder="Detailed specifications, dimensions, features..."
            />
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={saving}
            >
              {editingProduct ? "Save Changes" : "Create Product"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Quick Stock Adjustment Modal */}
      <Modal
        isOpen={Boolean(adjustingProduct)}
        onClose={() => setAdjustingProduct(null)}
        title={
          adjustingProduct
            ? `Adjust Stock: ${adjustingProduct.name}`
            : "Adjust Stock"
        }
        description={
          adjustingProduct
            ? `SKU: ${adjustingProduct.sku} • Current Available: ${adjustingProduct.stockQuantity} units`
            : undefined
        }
        maxWidth="sm"
      >
        {adjustingProduct && (
          <form onSubmit={handleSubmitStockAdjust} className="space-y-4">
            {stockAdjustError && (
              <div
                role="alert"
                className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs"
              >
                {stockAdjustError}
              </div>
            )}

            <Input
              label="New Stock Quantity"
              type="number"
              min={0}
              step={1}
              required
              value={stockAdjustmentVal}
              onChange={(e) => setStockAdjustmentVal(e.target.value)}
              helperText="Set the physical count available for fulfillment"
              placeholder="e.g. 50"
            />

            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setAdjustingProduct(null)}
                disabled={isAdjustingStock}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={isAdjustingStock}
              >
                Update Stock
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Confirmation Dialog for Destructive Action */}
      <ConfirmDialog
        isOpen={Boolean(deactivatingProduct)}
        onClose={() => setDeactivatingProduct(null)}
        onConfirm={handleDeactivate}
        title="Deactivate Product"
        message={`Are you sure you want to deactivate "${deactivatingProduct?.name}" (SKU: ${deactivatingProduct?.sku})? Deactivated products cannot be included in newly created customer orders.`}
        confirmText="Deactivate Product"
        cancelText="Keep Active"
        variant="danger"
        loading={actionLoading}
      />
    </AppLayout>
  );
}
