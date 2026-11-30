import crypto from 'node:crypto';
import { auditLog } from '../utils/logger.js';

const AUDIT_ROUTES = [
  '/api/auth/register',
  '/api/auth/login',
  '/api/auth/logout',
  '/api/auth/me',
  '/api/users/me',
  '/api/users/me/password',
  '/api/orders',
  '/api/bookings',
  '/api/admin',
];

const AUDIT_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

export function auditLogMiddleware(req, res, next) {
  const isAuditRoute = AUDIT_ROUTES.some(route => req.path.startsWith(route));
  const isAuditMethod = AUDIT_METHODS.has(req.method);

  if (!isAuditRoute || !isAuditMethod) {
    return next();
  }

  const startTime = Date.now();
  const requestId = req.headers['x-request-id'] || crypto.randomUUID();

  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const isError = res.statusCode >= 400;
    const isForbidden = res.statusCode === 403;

    if (isError || isForbidden || req.path.startsWith('/api/admin') || req.path.startsWith('/api/auth')) {
      const logData = {
        requestId,
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        duration,
        ip: req.ip,
        userAgent: req.get('user-agent'),
        userId: req.user?.id,
        userRole: req.user?.role,
      };

      if (isError || isForbidden) {
        auditLog.warn(logData, 'Security event');
      } else {
        auditLog.info(logData, 'Audit event');
      }
    }
  });

  next();
}