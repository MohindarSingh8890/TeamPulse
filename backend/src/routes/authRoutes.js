const express = require("express");
const router = express.Router();

const {
    signup,
    login,
    getMe,
    logout,
    addMember,
    getMembers,
    removeMember
} = require("../controllers/authController");

const { protect, ownerOnly } = require("../middleware/authMiddleware");

// Public routes
router.post("/signup", signup);
router.post("/login", login);

// Protected routes
router.get("/me", protect, getMe);
router.post("/logout", protect, logout);

// Owner-only routes (member management)
router.post("/members", protect, ownerOnly, addMember);
router.get("/members", protect, ownerOnly, getMembers);
router.delete("/members/:id", protect, ownerOnly, removeMember);

module.exports = router;