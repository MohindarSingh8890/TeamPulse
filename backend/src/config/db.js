const { Pool } = require("pg");
const databaseConfig = require("./databaseConfig");

module.exports = new Pool(databaseConfig);