// =============================================
// TeamPulse Socket.io Manager
// Initializes real-time WebSocket server and
// provides helpers to emit events to project rooms
// =============================================

const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");
require("dotenv").config();

let io = null;

/**
 * Initialize the Socket.io server and attach to the given HTTP server.
 * Sets up authentication middleware and connection handlers.
 * @param {http.Server} server - The HTTP server instance
 * @returns {Server} The initialized Socket.io server
 */
const initSocketIo = (server) => {
    io = new Server(server, {
        cors: {
            origin: process.env.FRONTEND_URL || "http://localhost:4200",
            methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
            credentials: true
        }
    });

    // Middleware: authenticate socket connection via JWT + session key
    io.use(async (socket, next) => {
        const token = socket.handshake.auth?.token;
        const sessionKey = socket.handshake.auth?.sessionKey;

        if (!token || !sessionKey) {
            return next(new Error("Not authorized: missing token or session key"));
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            // Validate session exists and hasn't expired
            const sessionResult = await pool.query(
                `SELECT * FROM sessions
                 WHERE session_key = $1 AND user_id = $2`,
                [sessionKey, decoded.id]
            );

            if (sessionResult.rows.length === 0) {
                return next(new Error("Session invalid or expired"));
            }

            // Attach user info to socket
            socket.userId = decoded.id;
            socket.userRole = sessionResult.rows[0].user_id;
            next();
        } catch (err) {
            console.error("Socket.io auth error:", err.message);
            next(new Error("Not authorized: invalid token"));
        }
    });

    // Handle connections
    io.on("connection", (socket) => {
        console.log(`🔌 User ${socket.userId} connected via Socket.io`);

        // Join a project room (for real-time updates on a specific project)
        socket.on("joinProject", (projectId) => {
            const room = `project_${projectId}`;
            socket.join(room);
            console.log(`👥 User ${socket.userId} joined ${room}`);
        });

        // Leave a project room
        socket.on("leaveProject", (projectId) => {
            const room = `project_${projectId}`;
            socket.leave(room);
            console.log(`👋 User ${socket.userId} left ${room}`);
        });

        // Handle disconnect
        socket.on("disconnect", (reason) => {
            console.log(`🔌 User ${socket.userId} disconnected: ${reason}`);
        });
    });

    console.log("Socket.io server initialized ✅");
    return io;
};

/**
 * Get the current io instance
 * @returns {Server|null}
 */
const getIo = () => io;

/**
 * Emit an event to all sockets in a specific project room.
 * @param {number} projectId - The project ID
 * @param {string} event - The event name
 * @param {*} data - The data payload
 */
const emitToProject = (projectId, event, data) => {
    if (!io) {
        console.warn("⚠️ Socket.io not initialized — event not emitted:", event);
        return;
    }
    const room = `project_${projectId}`;
    io.to(room).emit(event, data);
};

module.exports = {
    initSocketIo,
    getIo,
    emitToProject
};
