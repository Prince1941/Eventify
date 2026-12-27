import { recordAuditLog } from '../services/auditLogService.js';
import { ApiError } from './errorMiddleware.js';

export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      recordAuditLog({
        actor: req.user,
        actionType: 'SECURITY_UNAUTHORIZED_ACCESS',
        targetType: 'security',
        targetId: req.originalUrl,
        outcome: 'denied',
        reason: `Role "${req.user.role}" attempted access requiring ${allowedRoles.join(' or ')}`,
        metadata: { method: req.method, path: req.originalUrl },
      });
      return next(
        new ApiError(
          403,
          `Access denied. Required role: ${allowedRoles.join(' or ')}.`
        )
      );
    }

    return next();
  };
}
