// =============================================
// TeamPulse Comment Routes
// =============================================

const express = require("express");
const router = express.Router();

const {
    getTaskComments,
    addComment,
    deleteComment
} = require("../controllers/commentController");

const { protect } = require("../middleware/authMiddleware");

// All comment routes require authentication
router.use(protect);

// Get comments for a task
router.get("/tasks/:taskId/comments", getTaskComments);

// Add a comment to a task
router.post("/tasks/:taskId/comments", addComment);

// Delete a comment
router.delete("/comments/:id", deleteComment);

module.exports = router;