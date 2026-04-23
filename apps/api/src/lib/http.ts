import type { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "./auth.js";

export type AuthedRequest = Request & { userId: string; userEmail: string };

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const auth = req.header("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice("Bearer ".length) : null;
  if (!token) return res.status(401).json({ error: "missing_token" });
  try {
    const claims = verifyAccessToken(token);
    (req as AuthedRequest).userId = claims.sub;
    (req as AuthedRequest).userEmail = claims.email;
    return next();
  } catch {
    return res.status(401).json({ error: "invalid_token" });
  }
}

