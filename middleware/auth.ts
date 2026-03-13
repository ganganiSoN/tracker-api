// middleware/authMiddleware.ts
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

// 1. Extend the Express Request to accept our custom data
export interface AuthRequest extends Request {
  user?: string;
  riskData?: {
    riskScore: number;
    riskLevel: "Safe" | "Warning" | "Critical";
  };
}

// 2. Define what our JWT payload looks like
interface DecodedToken {
  id: string;
}

// 3. Type the middleware function
export const protect = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      token = req.headers.authorization.split(" ")[1];

      // Verify token (Typecast the secret as a string so TS doesn't panic if it's undefined)
      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET as string,
      ) as DecodedToken;

      // Attach the user ID to the request
      req.user = decoded.id;

      next();
    } catch (error) {
      res.status(401).json({ message: "Not authorized, token failed" });
    }
  }

  if (!token) {
    res.status(401).json({ message: "Not authorized, no token" });
  }
};
