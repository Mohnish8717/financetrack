/**
 * Simple logger utility.
 * Wraps console with timestamps and levels.
 */

const LOG_LEVELS = { DEBUG: 0, INFO: 1, WARN: 2, ERROR: 3 };
const CURRENT_LEVEL = LOG_LEVELS[process.env.LOG_LEVEL] || LOG_LEVELS.INFO;

function formatMessage(level, message, meta) {
  const timestamp = new Date().toISOString();
  const metaStr = meta ? ` ${JSON.stringify(meta)}` : '';
  return `[${timestamp}] [${level}] ${message}${metaStr}`;
}

const logger = {
  debug: (msg, meta) => {
    if (CURRENT_LEVEL <= LOG_LEVELS.DEBUG) console.debug(formatMessage('DEBUG', msg, meta));
  },
  info: (msg, meta) => {
    if (CURRENT_LEVEL <= LOG_LEVELS.INFO) console.info(formatMessage('INFO', msg, meta));
  },
  warn: (msg, meta) => {
    if (CURRENT_LEVEL <= LOG_LEVELS.WARN) console.warn(formatMessage('WARN', msg, meta));
  },
  error: (msg, meta) => {
    if (CURRENT_LEVEL <= LOG_LEVELS.ERROR) console.error(formatMessage('ERROR', msg, meta));
  },
};

module.exports = logger;
