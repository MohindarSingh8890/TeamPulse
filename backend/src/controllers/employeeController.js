const employeeModel = require("../models/employeeModel");

// GET all employees (scoped to the logged-in user's owner)
const getEmployees = async (req, res) => {
    try {
        // Determine the owner context
        // If user is owner, use their own id; if employee, use their owner_id
        const ownerId = req.user.role === "owner" ? req.user.id : req.user.owner_id;

        const employees = await employeeModel.getAllEmployees(ownerId);

        res.json(employees);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Server Error"
        });
    }
};


// CREATE employee (owner only)
const createEmployee = async (req, res) => {
    try {
        const {
            name,
            email,
            department,
            position,
            salary
        } = req.body;

        const ownerId = req.user.id;

        const employee = await employeeModel.createEmployee(
            name,
            email,
            department,
            position,
            salary,
            ownerId
        );

        res.status(201).json(employee);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Server Error"
        });
    }
};


// UPDATE employee (owner only, scoped)
const updateEmployee = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            name,
            email,
            department,
            position,
            salary
        } = req.body;

        const ownerId = req.user.id;

        const employee = await employeeModel.updateEmployee(
            id,
            name,
            email,
            department,
            position,
            salary,
            ownerId
        );

        if (!employee) {
            return res.status(404).json({
                message: "Employee not found or not authorized"
            });
        }

        res.json(employee);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Server Error"
        });
    }
};


// DELETE employee (owner only, scoped)
const deleteEmployee = async (req, res) => {
    try {
        const { id } = req.params;
        const ownerId = req.user.id;

        const employee = await employeeModel.deleteEmployee(id, ownerId);

        if (!employee) {
            return res.status(404).json({
                message: "Employee not found or not authorized"
            });
        }

        res.json({
            message: "Employee deleted successfully",
            employee: employee
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Server Error"
        });
    }
};


module.exports = {
    getEmployees,
    createEmployee,
    updateEmployee,
    deleteEmployee
};