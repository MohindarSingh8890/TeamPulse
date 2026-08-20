const express = require("express");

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

// All task routes require authentication
router.use(protect);

// Employee's own tasks
router.get("/my", getMyTasks);

// Get all tasks (owner and employees can view)
router.get("/", getTasks);

// Owner-only routes
router.post("/", ownerOnly, createTask);
router.put("/:id", ownerOnly, updateTask);
router.delete("/:id", ownerOnly, deleteTask);

// Employee can update their own task status
router.patch("/:id/status", updateTaskStatus);

module.exports = router;