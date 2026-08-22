const express = require("express");
const router = express.Router();
const db = require("../config/db");
const bcrypt = require("bcrypt");
const { protect, ownerOnly } = require("../middleware/authMiddleware");

// All user management routes are protected and owner-only.
// Scoped to "/users" so these middlewares do not block other
// /api routes (e.g. /api/dashboard) mounted after this router.
router.use("/users", protect, ownerOnly);

// GET all users (only the owner's own account and their members)
router.get("/users", async (req, res) => {
    try {
        const ownerId = req.user.id;

        const result = await db.query(
            `SELECT id, name, email, role, owner_id, created_at
             FROM users
             WHERE id = $1 OR owner_id = $1
             ORDER BY id`,
            [ownerId]
        );

        res.json(result.rows);

    } catch (error) {
        console.log(error);
        res.status(500).json({
            message: "Database error"
        });
    }
});

// Update User (owner can update their own account or their members)
router.put("/users/:id", protect, ownerOnly, async (req, res) => {
    const { id } = req.params;
    const { name, email, password } = req.body;
    const ownerId = req.user.id;

    try {
        // Only allow updating own account or members belonging to this owner
        const check = await db.query(
            "SELECT * FROM users WHERE id = $1 AND (id = $2 OR owner_id = $2)",
            [id, ownerId]
        );

        if (check.rows.length === 0) {
            return res.status(404).json({
                message: "User not found or not authorized"
            });
        }

        // Validate fields if provided
        if (name !== undefined && typeof name !== "string") {
            return res.status(400).json({ message: "Invalid name format" });
        }

        if (email !== undefined) {
            if (typeof email !== "string") {
                return res.status(400).json({ message: "Invalid email format" });
            }
            // Simple email validation
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                return res.status(400).json({ message: "Invalid email format" });
            }
        }

        let hashedPassword = check.rows[0].password;
        if (password) {
            if (typeof password !== "string" || password.length < 6) {
                return res.status(400).json({ message: "Password must be at least 6 characters" });
            }
            const salt = await bcrypt.genSalt(10);
            hashedPassword = await bcrypt.hash(password, salt);
        }

        // Build update query with only provided fields
        const updates = [];
        const values = [];
        let paramIndex = 1;

        if (name !== undefined) {
            updates.push(`name = $${paramIndex++}`);
            values.push(name);
        }

        if (email !== undefined) {
            updates.push(`email = $${paramIndex++}`);
            values.push(email);
        }

        if (hashedPassword !== check.rows[0].password) {
            updates.push(`password = $${paramIndex++}`);
            values.push(hashedPassword);
        }

        if (updates.length === 0) {
            return res.status(400).json({ message: "No valid fields to update" });
        }

        values.push(id);

        const result = await db.query(
            `UPDATE users
             SET ${updates.join(", ")}
             WHERE id = $${paramIndex}
             RETURNING id, name, email, role, owner_id`,
            values
        );

        res.json(result.rows[0]);

    } catch (error) {
        console.log(error);
        res.status(500).json({
            message: "Database error"
        });
    }
});

// Delete User (owner can delete their members)
router.delete("/users/:id", async (req, res) => {
    const { id } = req.params;
    const ownerId = req.user.id;

    try {
        const result = await db.query(
            `DELETE FROM users
             WHERE id = $1 AND owner_id = $2 AND role = 'employee'
             RETURNING id, name, email`,
            [id, ownerId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "User not found or not authorized to delete"
            });
        }

        res.json({
            message: "User deleted successfully",
            user: result.rows[0]
        });

    } catch (error) {
        console.log(error);
        res.status(500).json({
            message: "Database error"
        });
    }
});

module.exports = router;