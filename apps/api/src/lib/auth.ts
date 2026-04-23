import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { env } from "../env.js";

export type JwtClaims = { sub: string; email: string };

export function signAccessToken(claims: JwtClaims): string {
  return jwt.sign(claims, env.JWT_SECRET, { expiresIn: "15m" });
}

export function verifyAccessToken(token: string): JwtClaims {
  return jwt.verify(token, env.JWT_SECRET) as JwtClaims;
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  return argon2.verify(hash, password);
}

