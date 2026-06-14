import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface CustomerRequest extends Request {
  customerId?: number;
}

export function requireCustomer(req: CustomerRequest, res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  try {
    const payload = jwt.verify(auth.slice(7), process.env.JWT_SECRET!) as { customerId: number };
    req.customerId = payload.customerId;
    next();
  } catch {
    res.status(401).json({ error: 'Недействительный токен' });
  }
}

export function extractCustomer(req: CustomerRequest, _res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    try {
      const payload = jwt.verify(auth.slice(7), process.env.JWT_SECRET!) as { customerId: number };
      req.customerId = payload.customerId;
    } catch {}
  }
  next();
}
