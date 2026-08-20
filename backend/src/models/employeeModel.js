const pool = require("../config/db");

// Get all employees for a specific owner
const getAllEmployees = async (ownerId) => {
    const result = await pool.query(
        "SELECT * FROM employees WHERE owner_id = $1 ORDER BY id",
        [ownerId]
    );

    return result.rows;
};


// Create employee for a specific owner
const createEmployee = async (
    name,
    email,
    department,
    position,
    salary,
    ownerId
) => {
    const result = await pool.query(
        `INSERT INTO employees
        (name, email, department, position, salary, owner_id)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *`,
        [name, email, department, position, salary, ownerId]
    );

    return result.rows[0];
};


// Update employee (only if it belongs to the owner)
const updateEmployee = async (
    id,
    name,
    email,
    department,
    position,
    salary,
    ownerId
) => {
    // Build update query with only provided fields
    const updates = [];
    const values = [];
    let paramIndex = 1;

    if (name !== undefined) {
        updates.push(`name = $${paramIndex++}`);
        values.push(name);
    }

    if (email !== undefined) {
        updates.push(`email = $${paramIndex++}`);
        values.push(email);
    }

    if (department !== undefined) {
        updates.push(`department = $${paramIndex++}`);
        values.push(department);
    }

    if (position !== undefined) {
        updates.push(`position = $${paramIndex++}`);
        values.push(position);
    }

    if (salary !== undefined) {
        updates.push(`salary = $${paramIndex++}`);
        values.push(salary);
    }

    if (updates.length === 0) {
        return null; // No fields to update
    }

    values.push(id);
    values.push(ownerId);

    const result = await pool.query(
        `UPDATE employees
         SET ${updates.join(", ")}
         WHERE id = $${paramIndex} AND owner_id = $${paramIndex + 1}
         RETURNING *`,
        values
    );

    return result.rows[0];
};


// Delete employee (only if it belongs to the owner)
const deleteEmployee = async (id, ownerId) => {
    const result = await pool.query(
        "DELETE FROM employees WHERE id = $1 AND owner_id = $2 RETURNING *",
        [id, ownerId]
    );

    return result.rows[0];
};


module.exports = {
    getAllEmployees,
    createEmployee,
    updateEmployee,
    deleteEmployee
};