import type { Request, Response, NextFunction } from "express";
import { verifyToken } from "../services/auth";

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing login token" });
    return;
  }

  const userId = verifyToken(header.slice(7));
  if (userId === null) {
    res.status(401).json({ error: "Invalid or expired token" });
    return;
  }

  res.locals.userId = userId;
  next();
}