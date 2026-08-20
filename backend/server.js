const app = require("./src/app");
const { runMigrations } = require("./src/config/migrations/runMigrations");
const { initSocketIo } = require("./src/utils/socketManager");
const { Pool } = require("pg");
require("dotenv").config();

// Database connection pool
const pool = new Pool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT) : 5432
});

(async () => {
    try {
        // Test database connection
        await pool.query("SELECT 1");
        console.log("Database connected successfully 🚀");

        // Run migrations
        await runMigrations();

        const port = process.env.PORT || 5000;
        const server = app.listen(port, () => {
            console.log(`Server Running on Port ${port}`);
        });

        // Initialize Socket.io for real-time collaboration
        initSocketIo(server);

        // Graceful shutdown
        const gracefulShutdown = async () => {
            console.log("\nShutting down server...");
            server.close(async () => {
                console.log("Server closed.");
                try {
                    await pool.end();
                    console.log("Database pool closed.");
                } catch (error) {
                    console.error("Error closing database pool:", error);
                }
                process.exit(0);
            });
        };

        process.on("SIGTERM", gracefulShutdown);
        process.on("SIGINT", gracefulShutdown);

        // Handle unhandled promise rejections
        process.on("unhandledRejection", (err) => {
            console.error("Unhandled Rejection:", err);
            gracefulShutdown();
        });

    } catch (error) {
        console.error("Failed to initialize:", error.message);
        process.exit(1);
    }
})();