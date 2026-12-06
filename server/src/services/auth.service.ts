import { Role } from "@prisma/client";
import { prisma } from "../db/prisma.js";
import { comparePassword, hashPassword } from "../utils/password.js";
import { signToken } from "../utils/jwt.js";
import { AppError } from "../middlewares/errorHandler.js";
import type { LoginInput, RegisterCustomerInput } from "../schemas/auth.schema.js";

// Dummy hash for constant-time comparison when email is not found
const DUMMY_HASH =
  "$2a$12$K8yXF9wE2eZc0Xl2p0o4ueYf4P7aP8r3d9l2h5k1j7m9n2b4v6c8e";

export class AuthService {
  async login(input: LoginInput) {
    const user = await prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
      include: { customerProfile: true },
    });

    const hashToCompare = user ? user.passwordHash : DUMMY_HASH;
    const isMatch = await comparePassword(input.password, hashToCompare);

    if (!user || !isMatch) {
      // Intentionally generic to avoid leaking whether the email exists
      throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }

    const payload = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      customerId: user.customerProfile?.id ?? null,
    };

    const token = signToken(payload);

    return {
      user: payload,
      token,
    };
  }

  async getCurrentUser(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
        customerProfile: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
      },
    });

    if (!user) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }

    return user;
  }

  async registerCustomer(input: RegisterCustomerInput) {
    const normalizedEmail = input.email.toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      throw new AppError(
        "An account with this email address already exists",
        409,
        "EMAIL_IN_USE"
      );
    }

    const passwordHash = await hashPassword(input.password);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: input.name,
          email: normalizedEmail,
          passwordHash,
          role: Role.CUSTOMER,
        },
      });

      const customer = await tx.customer.create({
        data: {
          userId: user.id,
          name: input.name,
          email: normalizedEmail,
          phone: input.phone,
        },
      });

      return { user, customer };
    });

    const payload = {
      id: result.user.id,
      email: result.user.email,
      name: result.user.name,
      role: result.user.role,
      customerId: result.customer.id,
    };

    const token = signToken(payload);

    return {
      user: payload,
      token,
    };
  }
}

export const authService = new AuthService();
