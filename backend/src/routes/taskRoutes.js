const express = require("express");
const { body, validationResult } = require("express-validator");

const {
    getTasks,
    getMyTasks,
    createTask,
    updateTask,
    updateTaskStatus,
    deleteTask
} = require("../controllers/taskController");

const { protect, ownerOnly } = require("../middleware/authMiddleware");

const router = express.Router();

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

// All task routes require authentication
router.use(protect);

// Employee's own tasks
router.get("/my", getMyTasks);

// Get all tasks (owner and employees can view)
router.get("/", getTasks);

// Owner-only routes
router.post("/",
    ownerOnly,
    [
        body("title").trim().notEmpty().withMessage("Title is required"),
        body("projectId").isInt().withMessage("Valid projectId is required")
    ],
    validate,
    createTask
);
router.put("/:id", ownerOnly, updateTask);
router.delete("/:id", ownerOnly, deleteTask);

// Employee can update their own task status
router.patch("/:id/status",
    [
        body("status").isIn(["todo", "in progress", "done"]).withMessage("Invalid status value")
    ],
    validate,
    updateTaskStatus
);

module.exports = router;