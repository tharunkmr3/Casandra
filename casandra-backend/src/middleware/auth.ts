import { Request, Response, NextFunction } from "express";
import { supabaseAdmin } from "../lib/supabase";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    name?: string;
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      success: false,
      message: "Access token is required",
      error: "MISSING_TOKEN",
    });
    return;
  }

  const accessToken = authHeader.split(" ")[1];

  try {
    const { data, error } = await supabaseAdmin.auth.getUser(accessToken);

    if (error || !data.user) {
      res.status(401).json({
        success: false,
        message: "Invalid or expired token",
        error: "INVALID_TOKEN",
      });
      return;
    }

    req.user = {
      id: data.user.id,
      email: data.user.email || "",
      name: data.user.user_metadata?.name,
    };

    next();
  } catch {
    res.status(401).json({
      success: false,
      message: "Authentication failed",
      error: "AUTH_FAILED",
    });
  }
}

export function optionalAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    next();
    return;
  }

  const accessToken = authHeader.split(" ")[1];

  supabaseAdmin.auth
    .getUser(accessToken)
    .then(({ data, error }) => {
      if (!error && data.user) {
        req.user = {
          id: data.user.id,
          email: data.user.email || "",
          name: data.user.user_metadata?.name,
        };
      }
      next();
    })
    .catch(() => {
      next();
    });
}




