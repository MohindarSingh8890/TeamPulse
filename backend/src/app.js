const express = require("express");
const cors = require("cors");

const pool = require("./config/db");

const userRoutes = require("./routes/userRoutes");
const employeeRoutes = require("./routes/employeeRoutes");
const authRoutes = require("./routes/authRoutes");
const projectRoutes = require("./routes/projectRoutes");
const taskRoutes = require("./routes/taskRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const commentRoutes = require("./routes/commentRoutes");
const { corsOptions } = require("./config/corsConfig");

const app = express();

// Security headers
app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("X-XSS-Protection", "1; mode=block");
    next();
});

app.use(cors(corsOptions));
app.use(express.json({ limit: "10mb" }));

// Basic route
app.get("/", (req, res) => {
    res.send("TeamPulse Backend Running 🚀");
});

app.get("/health", async (req, res) => {
    try {
        await pool.query("SELECT 1");
        res.json({ status: "ok" });
    } catch (error) {
        console.error("Health check failed:", error.message);
        res.status(503).json({ status: "unavailable" });
    }
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api", userRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api", commentRoutes);

// Global error handler
app.use((err, req, res, next) => {
    console.error(err);

    // Handle Sequelize/Prisma validation errors (if any)
    if (err.name === "ValidationError") {
        return res.status(400).json({
            message: "Validation error",
            error: err.message
        });
    }

    // Handle JWT errors
    if (err.name === "JsonWebTokenError") {
        return res.status(401).json({
            message: "Invalid token"
        });
    }

    // Handle expired token
    if (err.name === "TokenExpiredError") {
        return res.status(401).json({
            message: "Token expired"
        });
    }

    // Handle cast errors (invalid ObjectId)
    if (err.name === "CastError") {
        return res.status(400).json({
            message: "Invalid input"
        });
    }

    // Default error
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({
        message: err.message || "Server error",
        ...(process.env.NODE_ENV === "development" && { stack: err.stack })
    });
});

module.exports = app;
