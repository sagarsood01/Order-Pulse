export type Role = "ADMIN" | "MANAGER" | "STAFF" | "CUSTOMER";

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export type PaymentStatus = "PENDING" | "COMPLETED" | "FAILED" | "REFUNDED";

export type PaymentMethod =
  | "CREDIT_CARD"
  | "DEBIT_CARD"
  | "UPI"
  | "NET_BANKING"
  | "CASH_ON_DELIVERY";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  customerId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  description?: string | null;
  price: number | string;
  stockQuantity: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  createdAt: string;
  updatedAt: string;
  orders?: Array<{
    id: string;
    orderNumber: string;
    status: OrderStatus;
    totalAmount: number | string;
    createdAt: string;
  }>;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  unitPrice: number | string;
  lineTotal: number | string;
  product?: {
    id: string;
    name: string;
    sku: string;
    price?: number | string;
    stockQuantity?: number;
  };
}

export interface Payment {
  id: string;
  orderId: string;
  amount: number | string;
  method: PaymentMethod;
  status: PaymentStatus;
  transactionReference?: string | null;
  createdAt: string;
}

export interface OrderStatusHistory {
  id: string;
  orderId: string;
  previousStatus: OrderStatus | null;
  newStatus: OrderStatus;
  note?: string | null;
  createdAt: string;
  changedBy?: {
    id: string;
    name: string;
    role: string;
  } | null;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  status: OrderStatus;
  subtotal: number | string;
  tax: number | string;
  shippingFee: number | string;
  totalAmount: number | string;
  currency: string;
  shippingAddress: string;
  createdAt: string;
  updatedAt: string;
  customer?: Customer;
  items?: OrderItem[];
  payments?: Payment[];
  statusHistory?: OrderStatusHistory[];
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface DashboardMetrics {
  metrics: {
    totalOrders: number;
    qualifyingRevenue: number;
    pendingOrders: number;
    processingOrders: number;
    shippedOrders: number;
    deliveredOrders: number;
    cancelledOrders: number;
  };
  definitions: {
    totalOrders: string;
    qualifyingRevenue: string;
    pendingOrders: string;
    cancelledOrders: string;
  };
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: OrderStatus;
    totalAmount: number | string;
    currency: string;
    createdAt: string;
    customer?: {
      id: string;
      name: string;
      email: string;
    };
  }>;
}

export interface ApiError {
  code?: string;
  message: string;
  details?: unknown;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiError;
  message?: string;
}

class ApiClient {
  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const res = await fetch(endpoint, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    const body: ApiResponse<T> = await res.json().catch(() => ({
      success: false,
      error: { message: `HTTP Error ${res.status}: Failed to parse JSON response` },
    }));

    if (!res.ok || !body.success) {
      let message =
        body.error?.message ||
        `Request failed with status ${res.status}`;
      if (
        body.error?.details &&
        Array.isArray(body.error.details) &&
        body.error.details.length > 0
      ) {
        const detailsStr = (body.error.details as Array<{ field?: string; message: string }>)
          .map((d) => (d.field ? `${d.field}: ${d.message}` : d.message))
          .join("; ");
        message = `${message} (${detailsStr})`;
      }
      const err = new Error(message) as Error & {
        code?: string;
        status: number;
        details?: unknown;
      };
      err.code = body.error?.code;
      err.status = res.status;
      err.details = body.error?.details;
      throw err;
    }

    return body.data as T;
  }

  private async requestPaginated<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<{ items: T[]; pagination: Pagination }> {
    const res = await fetch(endpoint, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    const body = await res.json().catch(() => ({
      success: false,
      error: { message: `HTTP Error ${res.status}: Failed to parse JSON response` },
    }));

    if (!res.ok || !body.success) {
      let message =
        body.error?.message ||
        `Request failed with status ${res.status}`;
      if (
        body.error?.details &&
        Array.isArray(body.error.details) &&
        body.error.details.length > 0
      ) {
        const detailsStr = (body.error.details as Array<{ field?: string; message: string }>)
          .map((d) => (d.field ? `${d.field}: ${d.message}` : d.message))
          .join("; ");
        message = `${message} (${detailsStr})`;
      }
      const err = new Error(message) as Error & {
        code?: string;
        status: number;
        details?: unknown;
      };
      err.code = body.error?.code;
      err.status = res.status;
      err.details = body.error?.details;
      throw err;
    }

    return {
      items: (body.data as T[]) || [],
      pagination: body.pagination || {
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 1,
      },
    };
  }

  // Auth Endpoints
  auth = {
    login: async (credentials: { email: string; password: string }) => {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });
      const data: ApiResponse<{ user: User }> = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Login failed");
      }
      return data.data!.user;
    },

    logout: async () => {
      await fetch("/api/auth/logout", { method: "POST" });
    },

    me: async () => {
      const res = await fetch("/api/auth/me");
      const data: ApiResponse<{ user: User }> = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || "Not authenticated");
      }
      return data.data!.user;
    },
  };

  // Metrics Endpoints
  metrics = {
    getDashboard: async (params?: { startDate?: string; endDate?: string }) => {
      const query = new URLSearchParams();
      if (params?.startDate) query.set("startDate", params.startDate);
      if (params?.endDate) query.set("endDate", params.endDate);
      const qs = query.toString() ? `?${query.toString()}` : "";
      return this.request<DashboardMetrics>(`/api/proxy/metrics/dashboard${qs}`);
    },
  };

  // Orders Endpoints
  orders = {
    list: async (params?: {
      page?: number;
      limit?: number;
      status?: string;
      search?: string;
      startDate?: string;
      endDate?: string;
      customerId?: string;
    }) => {
      const query = new URLSearchParams();
      if (params?.page) query.set("page", String(params.page));
      if (params?.limit) query.set("limit", String(params.limit));
      if (params?.status) query.set("status", params.status);
      if (params?.search) query.set("search", params.search);
      if (params?.startDate) query.set("startDate", params.startDate);
      if (params?.endDate) query.set("endDate", params.endDate);
      if (params?.customerId) query.set("customerId", params.customerId);
      const qs = query.toString() ? `?${query.toString()}` : "";
      const result = await this.requestPaginated<Order>(`/api/proxy/orders${qs}`);
      return { orders: result.items, pagination: result.pagination };
    },

    create: async (data: {
      customerId?: string;
      items: Array<{ productId: string; quantity: number }>;
      shippingAddress: string;
      currency?: string;
    }) => {
      return this.request<Order>("/api/proxy/orders", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },

    get: async (id: string) => {
      return this.request<Order>(`/api/proxy/orders/${id}`);
    },

    updateStatus: async (
      id: string,
      data: { status: OrderStatus; note?: string }
    ) => {
      return this.request<Order>(`/api/proxy/orders/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify(data),
      });
    },

    recordPayment: async (
      id: string,
      data: {
        amount: number;
        method: PaymentMethod;
        status?: PaymentStatus;
        transactionReference?: string;
      }
    ) => {
      return this.request<Payment>(`/api/proxy/orders/${id}/payments`, {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
  };

  // Products Endpoints
  products = {
    list: async (params?: {
      page?: number;
      limit?: number;
      search?: string;
      sortBy?: string;
      sortOrder?: "asc" | "desc";
      isActive?: boolean;
    }) => {
      const query = new URLSearchParams();
      if (params?.page) query.set("page", String(params.page));
      if (params?.limit) query.set("limit", String(params.limit));
      if (params?.search) query.set("search", params.search);
      if (params?.sortBy) query.set("sortBy", params.sortBy);
      if (params?.sortOrder) query.set("sortOrder", params.sortOrder);
      if (params?.isActive !== undefined) {
        query.set("isActive", String(params.isActive));
      }
      const qs = query.toString() ? `?${query.toString()}` : "";
      const result = await this.requestPaginated<Product>(
        `/api/proxy/products${qs}`
      );
      return { products: result.items, pagination: result.pagination };
    },

    get: async (id: string) => {
      return this.request<Product>(`/api/proxy/products/${id}`);
    },

    create: async (data: {
      name: string;
      sku: string;
      description?: string;
      price: number;
      stockQuantity: number;
      isActive?: boolean;
    }) => {
      return this.request<Product>("/api/proxy/products", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },

    update: async (
      id: string,
      data: Partial<{
        name: string;
        sku: string;
        description: string;
        price: number;
        stockQuantity: number;
        isActive: boolean;
      }>
    ) => {
      return this.request<Product>(`/api/proxy/products/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      });
    },

    deactivate: async (id: string) => {
      return this.request<Product>(`/api/proxy/products/${id}/deactivate`, {
        method: "PATCH",
      });
    },
  };

  // Customers Endpoints
  customers = {
    list: async (params?: { page?: number; limit?: number; search?: string }) => {
      const query = new URLSearchParams();
      if (params?.page) query.set("page", String(params.page));
      if (params?.limit) query.set("limit", String(params.limit));
      if (params?.search) query.set("search", params.search);
      const qs = query.toString() ? `?${query.toString()}` : "";
      const result = await this.requestPaginated<Customer>(
        `/api/proxy/customers${qs}`
      );
      return { customers: result.items, pagination: result.pagination };
    },

    get: async (id: string) => {
      return this.request<Customer>(`/api/proxy/customers/${id}`);
    },

    create: async (data: { name: string; email: string; phone?: string }) => {
      return this.request<Customer>("/api/proxy/customers", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
  };
}

export const api = new ApiClient();
