const express = require("express");

const {
    getEmployees,
    createEmployee,
    updateEmployee,
    deleteEmployee
} = require("../controllers/employeeController");

const { protect, ownerOnly } = require("../middleware/authMiddleware");

const router = express.Router();

// All employee routes require authentication
router.use(protect);

// GET all employees (owner and employees can view)
router.get("/", getEmployees);

// CREATE employee (owner only)
router.post("/", ownerOnly, createEmployee);

// UPDATE employee (owner only)
router.put("/:id", ownerOnly, updateEmployee);

// DELETE employee (owner only)
router.delete("/:id", ownerOnly, deleteEmployee);

module.exports = router;