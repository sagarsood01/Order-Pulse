import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const signToken = (payload: object): string => {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
};

export const verifyToken = <T = unknown>(token: string): T => {
  return jwt.verify(token, env.JWT_SECRET) as T;
};
