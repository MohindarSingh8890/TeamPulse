const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../../.env.local") });
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

if (!process.env.DATABASE_URL && !(process.env.DB_HOST && process.env.DB_USER && process.env.DB_NAME)) {
    throw new Error("Configure DATABASE_URL or DB_HOST, DB_USER, and DB_NAME.");
}

const config = process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        port: Number.parseInt(process.env.DB_PORT || "5432", 10)
    };

if (process.env.DB_SSL === "true" || (process.env.DATABASE_URL && process.env.DB_SSL !== "false")) {
    config.ssl = { rejectUnauthorized: true };
}

module.exports = config;
