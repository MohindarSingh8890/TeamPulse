const express = require("express");

const {
    getProjects,
    getProject,
    createProject,
    updateProject,
    deleteProject,
    getProjectMembers,
    assignMemberToProject,
    removeMemberFromProject,
    getMyProjects
} = require("../controllers/projectController");

const {
    getProjectTasks
} = require("../controllers/taskController");

const { protect, ownerOnly } = require("../middleware/authMiddleware");

const router = express.Router();

// All project routes require authentication
router.use(protect);

// Employee's own projects
router.get("/my", getMyProjects);

// Get all projects (owner and employees can view)
router.get("/", getProjects);

// Get single project
router.get("/:id", getProject);

// Get project members
router.get("/:id/members", getProjectMembers);

// Get project tasks
router.get("/:id/tasks", getProjectTasks);

// Owner-only routes
router.post("/", ownerOnly, createProject);
router.put("/:id", ownerOnly, updateProject);
router.delete("/:id", ownerOnly, deleteProject);

// Assign/remove members (owner only)
router.post("/:id/members", ownerOnly, assignMemberToProject);
router.delete("/:id/members/:userId", ownerOnly, removeMemberFromProject);

module.exports = router;