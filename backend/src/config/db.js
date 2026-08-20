const { Pool } = require("pg");
require("dotenv").config();


const pool = new Pool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT) : 5432
});


// Test connection with a query instead of connect() to avoid connection leak
pool.query("SELECT 1")
    .then(() => {
        console.log("Database connected successfully 🚀");
    })
    .catch((err) => {
        console.log("Database connection failed ❌");
        console.log(err.message);
    });


module.exports = pool;