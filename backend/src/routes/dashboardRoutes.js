const express = require("express");
const router = express.Router();
const { getStats } = require("../controllers/dashboardController");
const { protect } = require("../middleware/authMiddleware");

// All dashboard routes require authentication
router.use(protect);

// GET dashboard stats (total projects, tasks, pending, completed, employees)
router.get("/stats", getStats);

module.exports = router;
