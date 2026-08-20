const pool = require("../config/db");

// @desc    Get dashboard stats for the logged-in user's owner scope
// @route   GET /api/dashboard/stats
// @access  Private (owner)
const getStats = async (req, res) => {
    try {
        // Determine owner context
        const ownerId = req.user.role === "owner" ? req.user.id : req.user.owner_id;

        const isOwner = req.user.role === "owner";
        const userId = req.user.id;

        // Owners see their workspace totals; employees see only assigned projects and tasks.
        const projectsResult = await pool.query(
            isOwner
                ? "SELECT COUNT(*) FROM projects WHERE owner_id = $1"
                : "SELECT COUNT(*) FROM project_members WHERE user_id = $1",
            [isOwner ? ownerId : userId]
        );

        // Total tasks, pending tasks, and completed tasks across this owner's projects
        const tasksResult = await pool.query(
            `SELECT
                COUNT(*)::int AS total,
                COUNT(CASE WHEN status = 'done' THEN 1 END)::int AS completed,
                COUNT(CASE WHEN status != 'done' THEN 1 END)::int AS pending
             FROM tasks t
             JOIN projects p ON p.id = t.project_id
             WHERE p.owner_id = $1 ${isOwner ? "" : "AND t.assigned_to = $2"}`,
            isOwner ? [ownerId] : [ownerId, userId]
        );

        // Total employees assigned to this owner
        const employeesResult = isOwner
            ? await pool.query(
                "SELECT COUNT(*)::int FROM users WHERE owner_id = $1 AND role = 'employee'",
                [ownerId]
            )
            : { rows: [{ count: 0 }] };

        res.json({
            totalProjects: parseInt(projectsResult.rows[0].count, 10),
            totalTasks: tasksResult.rows[0]?.total || 0,
            totalPendingTasks: tasksResult.rows[0]?.pending || 0,
            totalCompletedTasks: tasksResult.rows[0]?.completed || 0,
            totalEmployees: employeesResult.rows[0]?.count || 0
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error fetching dashboard stats" });
    }
};

module.exports = { getStats };
