import type { Prisma } from "@prisma/client";
import { prisma } from "../db/prisma.js";
import { AppError } from "../middlewares/errorHandler.js";
import type {
  CreateProductInput,
  UpdateProductInput,
  ListProductsQuery,
} from "../schemas/product.schema.js";

export class ProductService {
  async createProduct(input: CreateProductInput) {
    const existing = await prisma.product.findUnique({
      where: { sku: input.sku },
    });

    if (existing) {
      throw new AppError(
        `A product with SKU "${input.sku}" already exists`,
        409,
        "DUPLICATE_SKU"
      );
    }

    return prisma.product.create({
      data: {
        name: input.name,
        sku: input.sku,
        description: input.description,
        price: input.price,
        stockQuantity: input.stockQuantity,
        isActive: input.isActive ?? true,
      },
    });
  }

  async listProducts(query: ListProductsQuery) {
    const {
      page,
      limit,
      search,
      sortBy,
      sortOrder,
      isActive,
      minPrice,
      maxPrice,
      inStock,
    } = query;

    const where: Prisma.ProductWhereInput = {};

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) where.price.gte = minPrice;
      if (maxPrice !== undefined) where.price.lte = maxPrice;
    }

    if (inStock !== undefined) {
      where.stockQuantity = inStock ? { gt: 0 } : { lte: 0 };
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { sku: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }

    const [total, products] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
    ]);

    const totalPages = Math.ceil(total / limit) || 1;

    return {
      products,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  async getProductById(id: string) {
    const product = await prisma.product.findUnique({
      where: { id },
    });

    if (!product) {
      throw new AppError("Product not found", 404, "PRODUCT_NOT_FOUND");
    }

    return product;
  }

  async updateProduct(id: string, input: UpdateProductInput) {
    await this.getProductById(id);

    if (input.sku) {
      const existingSku = await prisma.product.findUnique({
        where: { sku: input.sku },
      });

      if (existingSku && existingSku.id !== id) {
        throw new AppError(
          `A product with SKU "${input.sku}" already exists`,
          409,
          "DUPLICATE_SKU"
        );
      }
    }

    return prisma.product.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.sku !== undefined && { sku: input.sku }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.price !== undefined && { price: input.price }),
        ...(input.stockQuantity !== undefined && {
          stockQuantity: input.stockQuantity,
        }),
        ...(input.isActive !== undefined && { isActive: input.isActive }),
      },
    });
  }

  async deactivateProduct(id: string) {
    await this.getProductById(id);

    return prisma.product.update({
      where: { id },
      data: { isActive: false },
    });
  }
}

export const productService = new ProductService();
