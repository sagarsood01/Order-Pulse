import dotenv from "dotenv";
import { z } from "zod";

// Load environment variables from .env file
dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().default(5001),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  CORS_ORIGIN: z.string().default("http://localhost:3000,http://localhost:3001"),
  DATABASE_URL: z
    .string()
    .default("postgresql://postgres:postgres@localhost:5432/ecommerce_oms?schema=public"),
  TEST_DATABASE_URL: z.string().optional(),
  JWT_SECRET: z.string().default("dev_jwt_secret_key_change_in_production_98124801248102"),
  JWT_EXPIRES_IN: z.string().default("1d"),
  TRUST_PROXY: z.string().optional(),
}).refine(
  (data) => {
    if (data.NODE_ENV === "production") {
      return (
        data.JWT_SECRET &&
        !data.JWT_SECRET.startsWith("dev_jwt_secret") &&
        data.JWT_SECRET.length >= 16
      );
    }
    return true;
  },
  {
    message:
      "Production deployment requires a secure, non-default JWT_SECRET of at least 16 characters",
    path: ["JWT_SECRET"],
  }
);

const parseEnv = () => {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("❌ Invalid environment variables:", parsed.error.format());
    throw new Error("Invalid environment variables");
  }
  return parsed.data;
};

export const env = parseEnv();
export type Env = z.infer<typeof envSchema>;
