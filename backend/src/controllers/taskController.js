const pool = require("../config/db");
const { emitToProject, emitToUser } = require("../utils/socketManager");
const { analyzeTask } = require("../services/aiService");

// @desc    Get all tasks for the owner's projects
// @route   GET /api/tasks
const getTasks = async (req, res) => {
    try {
        const isOwner = req.user.role === "owner";
        const result = await pool.query(
            `SELECT t.*, p.name AS project_name,
                    u.name AS assigned_to_name
             FROM tasks t
             JOIN projects p ON p.id = t.project_id
             LEFT JOIN users u ON u.id = t.assigned_to
             WHERE p.owner_id = $1 ${isOwner ? "" : "AND t.assigned_to = $2"}
             ORDER BY t.id`,
            isOwner ? [req.user.id] : [req.user.owner_id, req.user.id]
        );

        res.json(result.rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error fetching tasks" });
    }
};

// @desc    Get tasks for the logged-in employee (only their assigned tasks)
// @route   GET /api/tasks/my
const getMyTasks = async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT t.*, p.name AS project_name
             FROM tasks t
             JOIN projects p ON p.id = t.project_id
             WHERE t.assigned_to = $1
             ORDER BY t.id`,
            [userId]
        );

        res.json(result.rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error fetching my tasks" });
    }
};

// @desc    Get tasks for a specific project
// @route   GET /api/projects/:id/tasks
const getProjectTasks = async (req, res) => {
    try {
        const { id } = req.params;
        const ownerId = req.user.role === "owner" ? req.user.id : req.user.owner_id;

        // Verify project belongs to owner
        const isOwner = req.user.role === "owner";
        const projectCheck = await pool.query(
            isOwner
                ? "SELECT * FROM projects WHERE id = $1 AND owner_id = $2"
                : `SELECT p.* FROM projects p JOIN project_members pm ON pm.project_id = p.id
                   WHERE p.id = $1 AND p.owner_id = $2 AND pm.user_id = $3`,
            isOwner ? [id, ownerId] : [id, ownerId, req.user.id]
        );

        if (projectCheck.rows.length === 0) {
            return res.status(404).json({ message: "Project not found" });
        }

        const result = await pool.query(
            `SELECT t.*, u.name AS assigned_to_name
             FROM tasks t
             LEFT JOIN users u ON u.id = t.assigned_to
             WHERE t.project_id = $1 ${isOwner ? "" : "AND t.assigned_to = $2"}
             ORDER BY t.id`,
            isOwner ? [id] : [id, req.user.id]
        );

        res.json(result.rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error fetching project tasks" });
    }
};

// @desc    Create a task (owner only)
// @route   POST /api/tasks
const createTask = async (req, res) => {
    try {
        const { title, description, status, projectId, assignedTo } = req.body;
        const ownerId = req.user.id;

        if (!title || !projectId) {
            return res.status(400).json({ message: "Title and projectId are required" });
        }

        // Verify project belongs to owner
        const projectCheck = await pool.query(
            "SELECT * FROM projects WHERE id = $1 AND owner_id = $2",
            [projectId, ownerId]
        );

        if (projectCheck.rows.length === 0) {
            return res.status(404).json({ message: "Project not found" });
        }

        // If assignedTo is provided, verify the user is a member of this project
        if (assignedTo) {
            const memberCheck = await pool.query(
                `SELECT * FROM project_members
                 WHERE project_id = $1 AND user_id = $2 AND owner_id = $3`,
                [projectId, assignedTo, ownerId]
            );

            if (memberCheck.rows.length === 0) {
                return res.status(400).json({ message: "Assigned user is not a member of this project" });
            }
        }

        // Call AI service to analyze the task (category, priority, summary)
        const aiResult = await analyzeTask(title, description || "");

        const result = await pool.query(
            `INSERT INTO tasks (title, description, status, project_id, assigned_to, created_by, category, priority, ai_summary)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             RETURNING *`,
            [title, description || "", status || "todo", projectId, assignedTo || null, ownerId,
             aiResult.category, aiResult.priority, aiResult.summary]
        );

        // Emit real-time event to all project members
        emitToProject(projectId, "taskCreated", result.rows[0]);
        emitToUser(result.rows[0].assigned_to, "taskCreated", result.rows[0]);

        res.status(201).json(result.rows[0]);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error creating task" });
    }
};

// @desc    Update a task (owner only)
// @route   PUT /api/tasks/:id
const updateTask = async (req, res) => {
    try {
        const { id } = req.params;
        const { title, description, status, assignedTo } = req.body;
        const ownerId = req.user.id;

        // Verify task belongs to owner's project
        const taskCheck = await pool.query(
            `SELECT t.* FROM tasks t
             JOIN projects p ON p.id = t.project_id
             WHERE t.id = $1 AND p.owner_id = $2`,
            [id, ownerId]
        );

        if (taskCheck.rows.length === 0) {
            return res.status(404).json({ message: "Task not found or not authorized" });
        }

        const projectId = taskCheck.rows[0].project_id;

        // If assignedTo is provided, verify the user is a member of this project
        if (assignedTo !== undefined && assignedTo !== null && assignedTo !== "") {
            const memberCheck = await pool.query(
                `SELECT * FROM project_members
                 WHERE project_id = $1 AND user_id = $2 AND owner_id = $3`,
                [projectId, assignedTo, ownerId]
            );

            if (memberCheck.rows.length === 0) {
                return res.status(400).json({ message: "Assigned user is not a member of this project" });
            }
        }

        // Build update query with only provided fields
        const updates = [];
        const values = [];
        let paramIndex = 1;

        if (title !== undefined) {
            updates.push(`title = $${paramIndex++}`);
            values.push(title);
        }

        if (description !== undefined) {
            updates.push(`description = $${paramIndex++}`);
            values.push(description === "" ? "" : description);
        }

        if (status !== undefined) {
            // Validate status value
            const validStatuses = ["todo", "in progress", "done"];
            if (!validStatuses.includes(status)) {
                return res.status(400).json({ message: "Invalid status value" });
            }
            updates.push(`status = $${paramIndex++}`);
            values.push(status);
        }

        if (assignedTo !== undefined) {
            updates.push(`assigned_to = $${paramIndex++}`);
            values.push(assignedTo || null);
        }

        if (updates.length === 0) {
            return res.status(400).json({ message: "No fields to update" });
        }

        values.push(id);

        const result = await pool.query(
            `UPDATE tasks
             SET ${updates.join(", ")}
             WHERE id = $${paramIndex}
             RETURNING *`,
            values
        );

        // Emit real-time event to all project members
        emitToProject(projectId, "taskUpdated", result.rows[0]);
        emitToUser(result.rows[0].assigned_to, "taskUpdated", result.rows[0]);
        if (taskCheck.rows[0].assigned_to !== result.rows[0].assigned_to) {
            emitToUser(taskCheck.rows[0].assigned_to, "taskDeleted", { id: Number(id) });
        }

        res.json(result.rows[0]);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error updating task" });
    }
};

// @desc    Update task status (employee can update their own task status)
// @route   PATCH /api/tasks/:id/status
const updateTaskStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        const userId = req.user.id;

        if (!status) {
            return res.status(400).json({ message: "Status is required" });
        }

        // Validate status value
        const validStatuses = ["todo", "in progress", "done"];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ message: "Invalid status value" });
        }

        // Verify task is assigned to this user OR user is the owner
        const taskCheck = await pool.query(
            `SELECT t.* FROM tasks t
             JOIN projects p ON p.id = t.project_id
             WHERE t.id = $1 AND (t.assigned_to = $2 OR p.owner_id = $2)`,
            [id, userId]
        );

        if (taskCheck.rows.length === 0) {
            return res.status(404).json({ message: "Task not found or not authorized" });
        }

        const result = await pool.query(
            `UPDATE tasks SET status = $1 WHERE id = $2 RETURNING *`,
            [status, id]
        );

        // Emit real-time event to all project members
        emitToProject(taskCheck.rows[0].project_id, "taskStatusChanged", result.rows[0]);
        emitToUser(result.rows[0].assigned_to, "taskStatusChanged", result.rows[0]);

        res.json(result.rows[0]);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error updating task status" });
    }
};

// @desc    Delete a task (owner only)
// @route   DELETE /api/tasks/:id
const deleteTask = async (req, res) => {
    try {
        const { id } = req.params;
        const ownerId = req.user.id;

        const result = await pool.query(
            `DELETE FROM tasks t
             USING projects p
             WHERE t.id = $1 AND p.id = t.project_id AND p.owner_id = $2
             RETURNING t.*`,
            [id, ownerId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Task not found or not authorized" });
        }

        // Emit real-time event to all project members
        emitToProject(result.rows[0].project_id, "taskDeleted", { id });
        emitToUser(result.rows[0].assigned_to, "taskDeleted", { id: Number(id) });

        res.json({ message: "Task deleted successfully", task: result.rows[0] });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error deleting task" });
    }
};

module.exports = {
    getTasks,
    getMyTasks,
    getProjectTasks,
    createTask,
    updateTask,
    updateTaskStatus,
    deleteTask
};
