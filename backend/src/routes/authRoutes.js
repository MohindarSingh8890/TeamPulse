const express = require("express");
const { body, validationResult } = require("express-validator");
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

// Validation middleware
const validate = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            message: "Validation error",
            errors: errors.array().map(e => e.msg)
        });
    }
    next();
};

// Public routes with validation
router.post("/signup",
    [
        body("name").trim().notEmpty().withMessage("Name is required"),
        body("email").isEmail().withMessage("Valid email is required"),
        body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters")
    ],
    validate,
    signup
);

router.post("/login",
    [
        body("email").isEmail().withMessage("Valid email is required"),
        body("password").notEmpty().withMessage("Password is required")
    ],
    validate,
    login
);

// Protected routes
router.get("/me", protect, getMe);
router.post("/logout", protect, logout);

// Owner-only routes (member management)
router.post("/members",
    protect,
    ownerOnly,
    [
        body("name").trim().notEmpty().withMessage("Name is required"),
        body("email").isEmail().withMessage("Valid email is required"),
        body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters")
    ],
    validate,
    addMember
);
router.get("/members", protect, ownerOnly, getMembers);
router.delete("/members/:id", protect, ownerOnly, removeMember);

module.exports = router;