import { Role, type Prisma } from "@prisma/client";
import { prisma } from "../db/prisma.js";
import { AppError } from "../middlewares/errorHandler.js";
import type { AuthenticatedUser } from "../types/express.js";
import type {
  CreateCustomerInput,
  ListCustomersQuery,
} from "../schemas/customer.schema.js";

export class CustomerService {
  async createCustomer(input: CreateCustomerInput) {
    const existing = await prisma.customer.findUnique({
      where: { email: input.email.toLowerCase() },
    });

    if (existing) {
      throw new AppError(
        `A customer with email "${input.email}" already exists`,
        409,
        "DUPLICATE_CUSTOMER_EMAIL"
      );
    }

    return prisma.customer.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        phone: input.phone,
      },
    });
  }

  async listCustomers(query: ListCustomersQuery, requestingUser: AuthenticatedUser) {
    // Only staff and administrators may browse the complete customer directory
    if (requestingUser.role === Role.CUSTOMER) {
      throw new AppError(
        "Customers are not permitted to browse the customer directory",
        403,
        "FORBIDDEN"
      );
    }

    const { page, limit, search } = query;
    const where: Prisma.CustomerWhereInput = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
      ];
    }

    const [total, customers] = await Promise.all([
      prisma.customer.count({ where }),
      prisma.customer.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const totalPages = Math.ceil(total / limit) || 1;

    return {
      customers,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  async getCustomerById(id: string, requestingUser: AuthenticatedUser) {
    // Customer can only view their own record
    if (
      requestingUser.role === Role.CUSTOMER &&
      requestingUser.customerId !== id
    ) {
      throw new AppError(
        "You do not have permission to view other customer records",
        403,
        "FORBIDDEN"
      );
    }

    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        orders: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            totalAmount: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    });

    if (!customer) {
      throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");
    }

    return customer;
  }
}

export const customerService = new CustomerService();
