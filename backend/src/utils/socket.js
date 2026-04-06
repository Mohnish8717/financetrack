/**
 * WebSocket utility — manages the socket.io instance and user-specific rooms.
 */

const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const env = require('../config/environment');
const logger = require('./logger');

let io = null;

/**
 * Initialise the socket.io server with authentication.
 * @param {object} httpServer - The http.Server instance
 */
function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: '*', // In production, restrict this to your frontend URL
      methods: ['GET', 'POST'],
    },
  });

  // Authentication Middleware for Sockets
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) {
        return next(new Error('Authentication error: Token missing'));
      }

      const decoded = jwt.verify(token, env.JWT_SECRET);
      socket.user = decoded; // Contains userId, familyId, etc.
      next();
    } catch (err) {
      logger.error('Socket authentication failed', { error: err.message });
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const { userId, familyId } = socket.user;
    logger.info(`User connected via WebSocket: ${userId} (Family: ${familyId})`);

    // Join a private room for this user
    socket.join(`user:${userId}`);

    // Join a family room for broadcasts
    socket.join(`family:${familyId}`);

    socket.on('disconnect', () => {
      logger.info(`User disconnected from WebSocket: ${userId}`);
    });
  });

  return io;
}

/**
 * Get the socket.io instance.
 */
function getIO() {
  if (!io) {
    throw new Error('Socket.io has not been initialised.');
  }
  return io;
}

/**
 * Emit an event to a specific user.
 * @param {string} userId
 * @param {string} event
 * @param {object} data
 */
function emitToUser(userId, event, data) {
  if (io) {
    io.to(`user:${userId}`).emit(event, data);
  }
}

/**
 * Emit an event to all members of a family.
 * @param {string} familyId
 * @param {string} event
 * @param {object} data
 */
function emitToFamily(familyId, event, data) {
  if (io) {
    io.to(`family:${familyId}`).emit(event, data);
  }
}

module.exports = {
  initSocket,
  getIO,
  emitToUser,
  emitToFamily,
};
