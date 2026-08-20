const jwt = require("jsonwebtoken");
const pool = require("../config/db");
const crypto = require("crypto");

// Session timeout in milliseconds (20 minutes)
const SESSION_TIMEOUT_MS = 20 * 60 * 1000;

// Generate a unique session key
const generateSessionKey = () => {
    return crypto.randomBytes(32).toString("hex");
};

// Create a new session for a user
const createSession = async (userId) => {
    const sessionKey = generateSessionKey();
    const expiresAt = new Date(Date.now() + SESSION_TIMEOUT_MS);

    await pool.query(
        `INSERT INTO sessions (session_key, user_id, expires_at, last_activity)
         VALUES ($1, $2, $3, NOW())`,
        [sessionKey, userId, expiresAt]
    );

    return sessionKey;
};

// Validate session and update last_activity (rolling 20-min timeout)
const validateSession = async (sessionKey, userId) => {
    const result = await pool.query(
        `SELECT * FROM sessions
         WHERE session_key = $1 AND user_id = $2`,
        [sessionKey, userId]
    );

    if (result.rows.length === 0) {
        return { valid: false, reason: "Session not found" };
    }

    const session = result.rows[0];
    const now = new Date();

    // Check if session has expired (20 min inactivity)
    if (new Date(session.expires_at) < now) {
        // Delete expired session
        await pool.query("DELETE FROM sessions WHERE id = $1", [session.id]);
        return { valid: false, reason: "Session expired" };
    }

    // Rolling timeout: extend session by another 20 min on activity
    const newExpiresAt = new Date(now.getTime() + SESSION_TIMEOUT_MS);
    await pool.query(
        `UPDATE sessions
         SET expires_at = $1, last_activity = NOW()
         WHERE id = $2`,
        [newExpiresAt, session.id]
    );

    return { valid: true, session };
};

// Delete a session (logout)
const deleteSession = async (sessionKey) => {
    await pool.query("DELETE FROM sessions WHERE session_key = $1", [sessionKey]);
};

// Clean up expired sessions (call periodically)
const cleanupExpiredSessions = async () => {
    await pool.query("DELETE FROM sessions WHERE expires_at < NOW()");
};

// Delete old sessions for a user before creating a new one (cleanup)
const cleanupOldSessions = async (userId) => {
    try {
        await pool.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
    } catch (error) {
        console.error("Error cleaning up old sessions:", error.message);
    }
};

// Verify JWT token + session, attach user to request
const protect = async (req, res, next) => {
    let token;
    let sessionKey;

    if (req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
        token = req.headers.authorization.split(" ")[1];
    }

    // Session key sent via x-session-key header
    sessionKey = req.headers["x-session-key"];

    if (!token) {
        return res.status(401).json({
            message: "Not authorized, no token provided"
        });
    }

    if (!sessionKey) {
        return res.status(401).json({
            message: "Not authorized, no session key provided"
        });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Validate the session (checks expiry + rolling timeout)
        const sessionResult = await validateSession(sessionKey, decoded.id);

        if (!sessionResult.valid) {
            return res.status(401).json({
                message: sessionResult.reason || "Not authorized, session invalid"
            });
        }

        const result = await pool.query(
            "SELECT id, name, email, role, owner_id FROM users WHERE id = $1",
            [decoded.id]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                message: "Not authorized, user not found"
            });
        }

        req.user = result.rows[0];
        req.sessionKey = sessionKey;
        next();

    } catch (error) {
        console.error(error);
        return res.status(401).json({
            message: "Not authorized, token failed"
        });
    }
};

// Only allow owners to access
const ownerOnly = (req, res, next) => {
    if (req.user && req.user.role === "owner") {
        next();
    } else {
        return res.status(403).json({
            message: "Access denied. Only owners can perform this action."
        });
    }
};

module.exports = {
    protect,
    ownerOnly,
    createSession,
    validateSession,
    deleteSession,
    cleanupExpiredSessions,
    cleanupOldSessions,
    SESSION_TIMEOUT_MS
};