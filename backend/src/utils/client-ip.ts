import type { Request } from 'express';

/** The visitor's IP address. Depends on TRUST_PROXY_HOPS being correct. */
export const clientIp = (req: Request): string => req.ip ?? 'unknown';
