const pool = require("../config/db");
const { emitToProject } = require("../utils/socketManager");

// @desc    Get all projects for the logged-in user's owner
// @route   GET /api/projects
const getProjects = async (req, res) => {
    try {
        const isOwner = req.user.role === "owner";
        const result = await pool.query(
            `SELECT p.*,
                    (SELECT COUNT(*) FROM project_members pm WHERE pm.project_id = p.id) AS member_count,
                    (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS task_count
             FROM projects p
             ${isOwner ? "WHERE p.owner_id = $1" : "JOIN project_members pm ON pm.project_id = p.id WHERE pm.user_id = $1"}
             ORDER BY p.id`,
            [req.user.id]
        );

        res.json(result.rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error fetching projects" });
    }
};

// @desc    Get a single project (owner only)
// @route   GET /api/projects/:id
const getProject = async (req, res) => {
    try {
        const { id } = req.params;
        const ownerId = req.user.role === "owner" ? req.user.id : req.user.owner_id;

        const isOwner = req.user.role === "owner";
        const result = await pool.query(
            `SELECT p.*,
                    (SELECT COUNT(*) FROM project_members pm WHERE pm.project_id = p.id) AS member_count,
                    (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS task_count
             FROM projects p
             ${isOwner ? "WHERE p.id = $1 AND p.owner_id = $2" : "JOIN project_members pm ON pm.project_id = p.id WHERE p.id = $1 AND p.owner_id = $2 AND pm.user_id = $3"}`,
            isOwner ? [id, ownerId] : [id, ownerId, req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Project not found" });
        }

        res.json(result.rows[0]);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error fetching project" });
    }
};

// @desc    Create a project (owner only)
// @route   POST /api/projects
const createProject = async (req, res) => {
    try {
        const { name, description } = req.body;
        const ownerId = req.user.id;

        if (!name) {
            return res.status(400).json({ message: "Project name is required" });
        }

        const result = await pool.query(
            `INSERT INTO projects (name, description, owner_id)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [name, description || "", ownerId]
        );

        // Emit real-time event (project room may not be joined yet, but emit for future subscribers)
        emitToProject(result.rows[0].id, "projectCreated", result.rows[0]);

        res.status(201).json(result.rows[0]);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error creating project" });
    }
};

// @desc    Update a project (owner only)
// @route   PUT /api/projects/:id
const updateProject = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, description } = req.body;
        const ownerId = req.user.id;

        // Build update query with only provided fields
        const updates = [];
        const values = [];
        let paramIndex = 1;

        if (name !== undefined) {
            if (typeof name !== "string" || name.trim() === "") {
                return res.status(400).json({ message: "Project name must be a non-empty string" });
            }
            updates.push(`name = $${paramIndex++}`);
            values.push(name.trim());
        }

        if (description !== undefined) {
            updates.push(`description = $${paramIndex++}`);
            values.push(description === "" ? "" : description);
        }

        if (updates.length === 0) {
            return res.status(400).json({ message: "No fields to update" });
        }

        values.push(id);
        values.push(ownerId);

        const result = await pool.query(
            `UPDATE projects
             SET ${updates.join(", ")}
             WHERE id = $${paramIndex} AND owner_id = $${paramIndex + 1}
             RETURNING *`,
            values
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Project not found or not authorized" });
        }

        // Emit real-time event to all project members
        emitToProject(id, "projectUpdated", result.rows[0]);

        res.json(result.rows[0]);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error updating project" });
    }
};

// @desc    Delete a project (owner only)
// @route   DELETE /api/projects/:id
const deleteProject = async (req, res) => {
    try {
        const { id } = req.params;
        const ownerId = req.user.id;

        const result = await pool.query(
            `DELETE FROM projects
             WHERE id = $1 AND owner_id = $2
             RETURNING *`,
            [id, ownerId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Project not found or not authorized" });
        }

        // Emit real-time event to all project members BEFORE the room is cleaned up
        const { id: projectId } = result.rows[0];
        emitToProject(projectId, "projectDeleted", { id: projectId });

        res.json({ message: "Project deleted successfully", project: result.rows[0] });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error deleting project" });
    }
};

// @desc    Get members of a project (owner only)
// @route   GET /api/projects/:id/members
const getProjectMembers = async (req, res) => {
    try {
        const { id } = req.params;
        const ownerId = req.user.role === "owner" ? req.user.id : req.user.owner_id;

        // Verify project belongs to owner
        const projectCheck = await pool.query(
            "SELECT * FROM projects WHERE id = $1 AND owner_id = $2",
            [id, ownerId]
        );

        if (projectCheck.rows.length === 0) {
            return res.status(404).json({ message: "Project not found" });
        }

        const result = await pool.query(
            `SELECT u.id, u.name, u.email, u.role
             FROM project_members pm
             JOIN users u ON u.id = pm.user_id
             WHERE pm.project_id = $1 AND pm.owner_id = $2
             ORDER BY u.id`,
            [id, ownerId]
        );

        res.json(result.rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error fetching project members" });
    }
};

// @desc    Assign a member to a project (owner only)
// @route   POST /api/projects/:id/members
const assignMemberToProject = async (req, res) => {
    try {
        const { id } = req.params;
        const { userId } = req.body;
        const ownerId = req.user.id;

        if (!userId) {
            return res.status(400).json({ message: "userId is required" });
        }

        // Verify project belongs to owner
        const projectCheck = await pool.query(
            "SELECT * FROM projects WHERE id = $1 AND owner_id = $2",
            [id, ownerId]
        );

        if (projectCheck.rows.length === 0) {
            return res.status(404).json({ message: "Project not found" });
        }

        // Verify user is a member of this owner (employee)
        const userCheck = await pool.query(
            "SELECT * FROM users WHERE id = $1 AND owner_id = $2 AND role = 'employee'",
            [userId, ownerId]
        );

        if (userCheck.rows.length === 0) {
            return res.status(400).json({ message: "User is not a member of this owner" });
        }

        // Assign member to project
        const result = await pool.query(
            `INSERT INTO project_members (project_id, user_id, owner_id)
             VALUES ($1, $2, $3)
             ON CONFLICT (project_id, user_id) DO NOTHING
             RETURNING *`,
            [id, userId, ownerId]
        );

        if (result.rows.length === 0) {
            return res.status(400).json({ message: "Member already assigned to this project" });
        }

        // Emit real-time event to project room
        emitToProject(id, "memberAdded", result.rows[0]);

        res.status(201).json({ message: "Member assigned to project successfully", assignment: result.rows[0] });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error assigning member" });
    }
};

// @desc    Remove a member from a project (owner only)
// @route   DELETE /api/projects/:id/members/:userId
const removeMemberFromProject = async (req, res) => {
    try {
        const { id, userId } = req.params;
        const ownerId = req.user.id;

        const result = await pool.query(
            `DELETE FROM project_members
             WHERE project_id = $1 AND user_id = $2 AND owner_id = $3
             RETURNING *`,
            [id, userId, ownerId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: "Assignment not found" });
        }

        // Emit real-time event to project room
        emitToProject(id, "memberRemoved", { userId: parseInt(userId) });

        res.json({ message: "Member removed from project successfully" });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error removing member from project" });
    }
};

// @desc    Get projects for the logged-in user
// @route   GET /api/projects/my
const getMyProjects = async (req, res) => {
    try {
        const userId = req.user.id;
        const ownerId = req.user.role === "owner" ? req.user.id : req.user.owner_id;

        let result;

        if (req.user.role === "owner") {
            // For owners: show all their projects
            result = await pool.query(
                `SELECT p.*,
                        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS task_count
                 FROM projects p
                 WHERE p.owner_id = $1
                 ORDER BY p.id`,
                [ownerId]
            );
        } else {
            // For employees: show only projects they are assigned to
            result = await pool.query(
                `SELECT p.*,
                        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS task_count
                 FROM project_members pm
                 JOIN projects p ON p.id = pm.project_id
                 WHERE pm.user_id = $1
                 ORDER BY p.id`,
                [userId]
            );
        }

        res.json(result.rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error fetching my projects" });
    }
};

module.exports = {
    getProjects,
    getProject,
    createProject,
    updateProject,
    deleteProject,
    getProjectMembers,
    assignMemberToProject,
    removeMemberFromProject,
    getMyProjects
};
