// =============================================
// TeamPulse Comment Controller
// Handles task comments (create, list, delete)
// =============================================

const pool = require("../config/db");
const { emitToProject, emitToUser } = require("../utils/socketManager");

// @desc    Get all comments for a task
// @route   GET /api/tasks/:taskId/comments
const getTaskComments = async (req, res) => {
    try {
        const { taskId } = req.params;
        const ownerId = req.user.role === "owner" ? req.user.id : req.user.owner_id;
        const isOwner = req.user.role === "owner";

        // Verify task belongs to owner's project
        const taskCheck = await pool.query(
            `SELECT t.* FROM tasks t
             JOIN projects p ON p.id = t.project_id
             WHERE t.id = $1 AND p.owner_id = $2 ${isOwner ? "" : "AND t.assigned_to = $3"}`,
            isOwner ? [taskId, ownerId] : [taskId, ownerId, req.user.id]
        );

        if (taskCheck.rows.length === 0) {
            return res.status(404).json({ message: "Task not found or not authorized" });
        }

        const result = await pool.query(
            `SELECT c.*, u.name AS user_name
             FROM comments c
             JOIN users u ON u.id = c.user_id
             WHERE c.task_id = $1
             ORDER BY c.created_at ASC`,
            [taskId]
        );

        res.json(result.rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error fetching comments" });
    }
};

// @desc    Add a comment to a task
// @route   POST /api/tasks/:taskId/comments
const addComment = async (req, res) => {
    try {
        const { taskId } = req.params;
        const { content } = req.body;
        const userId = req.user.id;
        const ownerId = req.user.role === "owner" ? req.user.id : req.user.owner_id;
        const isOwner = req.user.role === "owner";

        if (!content || content.trim() === "") {
            return res.status(400).json({ message: "Comment content is required" });
        }

        // Verify task belongs to owner's project
        const taskCheck = await pool.query(
            `SELECT t.* FROM tasks t
             JOIN projects p ON p.id = t.project_id
             WHERE t.id = $1 AND p.owner_id = $2 ${isOwner ? "" : "AND t.assigned_to = $3"}`,
            isOwner ? [taskId, ownerId] : [taskId, ownerId, req.user.id]
        );

        if (taskCheck.rows.length === 0) {
            return res.status(404).json({ message: "Task not found or not authorized" });
        }

        const result = await pool.query(
            `INSERT INTO comments (task_id, user_id, content)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [taskId, userId, content.trim()]
        );

        // Get user name for the response
        const userResult = await pool.query(
            "SELECT name FROM users WHERE id = $1",
            [userId]
        );

        const comment = {
            ...result.rows[0],
            user_name: userResult.rows[0]?.name || "Unknown"
        };

        // Emit real-time event to all project members
        emitToProject(taskCheck.rows[0].project_id, "commentAdded", comment);
        emitToUser(taskCheck.rows[0].assigned_to, "commentAdded", comment);

        res.status(201).json(comment);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error adding comment" });
    }
};

// @desc    Delete a comment (owner or comment author)
// @route   DELETE /api/comments/:id
const deleteComment = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;
        const ownerId = req.user.role === "owner" ? req.user.id : req.user.owner_id;

        // Verify comment exists and user has permission
        const commentCheck = await pool.query(
            `SELECT c.*, t.project_id, t.assigned_to FROM comments c
             JOIN tasks t ON t.id = c.task_id
             JOIN projects p ON p.id = t.project_id
             WHERE c.id = $1 AND (c.user_id = $2 OR p.owner_id = $3)`,
            [id, userId, ownerId]
        );

        if (commentCheck.rows.length === 0) {
            return res.status(404).json({ message: "Comment not found or not authorized" });
        }

        const result = await pool.query(
            "DELETE FROM comments WHERE id = $1 RETURNING *",
            [id]
        );

        // Emit real-time event
        emitToProject(commentCheck.rows[0].project_id, "commentDeleted", { id: parseInt(id) });
        emitToUser(commentCheck.rows[0].assigned_to, "commentDeleted", { id: parseInt(id) });

        res.json({ message: "Comment deleted successfully", comment: result.rows[0] });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error deleting comment" });
    }
};

module.exports = {
    getTaskComments,
    addComment,
    deleteComment
};
