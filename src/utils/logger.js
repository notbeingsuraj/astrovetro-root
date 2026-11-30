/**
 * Simple structured logger for audit and security events
 * Outputs JSON to stdout/stderr for log aggregation
 */

const LOG_LEVELS = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const currentLevel = LOG_LEVELS[process.env.LOG_LEVEL?.toLowerCase()] ?? LOG_LEVELS.info;

function formatEntry(level, message, meta = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...meta,
  };
  // Redact sensitive fields
  const redacted = { ...entry };
  const sensitiveKeys = ['password', 'token', 'secret', 'authorization', 'cookie', 'authorization'];
  for (const key of Object.keys(redacted)) {
    if (sensitiveKeys.some(k => key.toLowerCase().includes(k))) {
      redacted[key] = '[REDACTED]';
    }
  }
  return JSON.stringify(redacted);
}

export const auditLog = {
  debug: (meta, message) => {
    if (LOG_LEVELS.debug >= currentLevel) console.log(formatEntry('debug', message, meta));
  },
  info: (meta, message) => {
    if (LOG_LEVELS.info >= currentLevel) console.log(formatEntry('info', message, meta));
  },
  warn: (meta, message) => {
    if (LOG_LEVELS.warn >= currentLevel) console.warn(formatEntry('warn', message, meta));
  },
  error: (meta, message) => {
    if (LOG_LEVELS.error >= currentLevel) console.error(formatEntry('error', message, meta));
  },
};

export const securityLog = {
  info: (meta, message) => auditLog.info(meta, message),
  warn: (meta, message) => auditLog.warn(meta, message),
  error: (meta, message) => auditLog.error(meta, message),
};