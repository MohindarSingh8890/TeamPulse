require("dotenv").config();

const app = require("./src/app");
const pool = require("./src/config/db");
const { allowedOrigins } = require("./src/config/corsConfig");
const { runMigrations } = require("./src/config/migrations/runMigrations");
const { initSocketIo } = require("./src/utils/socketManager");

if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET must be configured.");
}
if (process.env.NODE_ENV === "production" && process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters in production.");
}
if (process.env.NODE_ENV === "production" && allowedOrigins.length === 0) {
    throw new Error("Set FRONTEND_URLS to the deployed frontend origin in production.");
}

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