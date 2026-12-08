const configuredOrigins = process.env.FRONTEND_URLS || process.env.FRONTEND_URL;
const allowedOrigins = (configuredOrigins || (process.env.NODE_ENV === "production" ? "" : "http://localhost:4200"))
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

const corsOptions = {
    origin(origin, callback) {
        callback(null, !origin || allowedOrigins.includes(origin));
    }
};

module.exports = { allowedOrigins, corsOptions };
