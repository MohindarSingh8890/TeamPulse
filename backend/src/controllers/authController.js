const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");
const { createSession, deleteSession, cleanupOldSessions } = require("../middleware/authMiddleware");

// Generate JWT token
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || "7d"
    });
};

// @desc    Register a new owner account
// @route   POST /api/auth/signup
const signup = async (req, res) => {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
        return res.status(400).json({
            message: "Please provide name, email and password"
        });
    }

    try {
        // Check if user already exists
        const existing = await pool.query(
            "SELECT * FROM users WHERE email = $1",
            [email]
        );

        if (existing.rows.length > 0) {
            return res.status(400).json({
                message: "User already exists with this email"
            });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create owner account (role = owner, owner_id = NULL)
        const result = await pool.query(
            `INSERT INTO users (name, email, password, role)
             VALUES ($1, $2, $3, 'owner')
             RETURNING id, name, email, role, owner_id`,
            [name, email, hashedPassword]
        );

        const user = result.rows[0];

        // Create a session for immediate login
        const sessionKey = await createSession(user.id);

        res.status(201).json({
            message: "Account created successfully",
            token: generateToken(user.id),
            sessionKey,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Server error during signup"
        });
    }
};

// @desc    Login user (owner or employee)
// @route   POST /api/auth/login
const login = async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({
            message: "Please provide email and password"
        });
    }

    try {
        const result = await pool.query(
            "SELECT * FROM users WHERE email = $1",
            [email]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const user = result.rows[0];

        // Compare password
        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Clean up old sessions for this user before creating a new one
        await cleanupOldSessions(user.id);

        // Create a session for this login
        const sessionKey = await createSession(user.id);

        res.json({
            message: "Login successful",
            token: generateToken(user.id),
            sessionKey,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                owner_id: user.owner_id
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Server error during login"
        });
    }
};

// @desc    Get current logged-in user
// @route   GET /api/auth/me
const getMe = async (req, res) => {
    res.json({
        user: req.user
    });
};

// @desc    Logout (destroys session)
// @route   POST /api/auth/logout
const logout = async (req, res) => {
    try {
        // Delete the session from database
        if (req.sessionKey) {
            await deleteSession(req.sessionKey);
        }

        res.json({
            message: "Logged out successfully"
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Server error during logout"
        });
    }
};

// @desc    Owner adds a member (employee) with common password
// @route   POST /api/auth/members
const addMember = async (req, res) => {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
        return res.status(400).json({
            message: "Please provide name, email and password"
        });
    }

    try {
        // Only owners can add members (checked by ownerOnly middleware)
        const ownerId = req.user.id;

        // Check if email already exists
        const existing = await pool.query(
            "SELECT * FROM users WHERE email = $1",
            [email]
        );

        if (existing.rows.length > 0) {
            return res.status(400).json({
                message: "User already exists with this email"
            });
        }

        // Hash the common password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create employee user linked to this owner
        const result = await pool.query(
            `INSERT INTO users (name, email, password, role, owner_id)
             VALUES ($1, $2, $3, 'employee', $4)
             RETURNING id, name, email, role, owner_id`,
            [name, email, hashedPassword, ownerId]
        );

        const member = result.rows[0];

        res.status(201).json({
            message: "Member added successfully",
            member: {
                id: member.id,
                name: member.name,
                email: member.email,
                role: member.role
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Server error while adding member"
        });
    }
};

// @desc    Get all members of the logged-in owner
// @route   GET /api/auth/members
const getMembers = async (req, res) => {
    try {
        const ownerId = req.user.id;

        const result = await pool.query(
            `SELECT id, name, email, role, created_at
             FROM users
             WHERE owner_id = $1
             ORDER BY id`,
            [ownerId]
        );

        res.json(result.rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Server error while fetching members"
        });
    }
};

// @desc    Owner removes a member
// @route   DELETE /api/auth/members/:id
const removeMember = async (req, res) => {
    const { id } = req.params;
    const ownerId = req.user.id;

    try {
        // Only delete members that belong to this owner
        const result = await pool.query(
            `DELETE FROM users
             WHERE id = $1 AND owner_id = $2 AND role = 'employee'
             RETURNING id, name, email`,
            [id, ownerId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Member not found or not authorized to delete"
            });
        }

        res.json({
            message: "Member removed successfully",
            member: result.rows[0]
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Server error while removing member"
        });
    }
};

module.exports = {
    signup,
    login,
    getMe,
    logout,
    addMember,
    getMembers,
    removeMember
};
