const express = require("express");
const { body, validationResult } = require("express-validator");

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
router.post("/",
    ownerOnly,
    [
        body("name").trim().notEmpty().withMessage("Project name is required")
    ],
    validate,
    createProject
);
router.put("/:id", ownerOnly, updateProject);
router.delete("/:id", ownerOnly, deleteProject);

// Assign/remove members (owner only)
router.post("/:id/members",
    ownerOnly,
    [
        body("userId").isInt().withMessage("Valid userId is required")
    ],
    validate,
    assignMemberToProject
);
router.delete("/:id/members/:userId", ownerOnly, removeMemberFromProject);

module.exports = router;