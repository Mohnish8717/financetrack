/**
 * Server entry point.
 * Initialises the database, then starts listening on the configured port.
 */

const app = require('./src/app');
const { getDatabase } = require('./src/config/database');
const env = require('./src/config/environment');
const logger = require('./src/utils/logger');
const { initSocket } = require('./src/utils/socket');

// Initialise database (creates tables if they don't exist)
getDatabase();
logger.info('Database initialised');

const server = app.listen(env.PORT, () => {
  logger.info(`Personal Finance Tracker API running on http://localhost:${env.PORT}`);
  logger.info(`Environment: ${env.NODE_ENV}`);
});

// Initialise WebSockets
initSocket(server);
logger.info('WebSockets initialised');

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received — shutting down gracefully');
  server.close(() => {
    const { closeDatabase } = require('./src/config/database');
    closeDatabase();
    process.exit(0);
  });
});

module.exports = server;
