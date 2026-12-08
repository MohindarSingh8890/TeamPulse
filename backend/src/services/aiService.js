// =============================================
// TeamPulse AI Service Client
// Calls the Python FastAPI service to analyze tasks
// =============================================

const axios = require("axios");
require("dotenv").config();

const AI_SERVICE_URL = process.env.AI_SERVICE_URL ||
    (process.env.NODE_ENV === "production" ? "" : "http://localhost:8000");

/**
 * Analyze a task description using the Python AI service.
 * Returns category, priority, and summary.
 * Falls back gracefully if the AI service is unavailable.
 */
const analyzeTask = async (title, description) => {
    if (!AI_SERVICE_URL) {
        return fallbackAnalysis(title, description);
    }

    try {
        const response = await axios.post(`${AI_SERVICE_URL}/analyze`, {
            title: title || "",
            description: description || ""
        }, {
            timeout: 10000 // 10 second timeout
        });

        return {
            category: response.data.category || "Task",
            priority: response.data.priority || "Medium",
            summary: response.data.summary || title || ""
        };
    } catch (error) {
        console.warn("⚠️ AI service unavailable, using fallback analysis:", error.message);
        return fallbackAnalysis(title, description);
    }
};

/**
 * Fallback analysis when AI service is down.
 * Uses simple keyword-based logic.
 */
const fallbackAnalysis = (title, description) => {
    const text = `${title} ${description}`.toLowerCase();

    // Category detection
    let category = "Task";
    if (text.includes("bug") || text.includes("error") || text.includes("fix") ||
        text.includes("broken") || text.includes("crash") || text.includes("fail")) {
        category = "Bug";
    } else if (text.includes("feature") || text.includes("add") || text.includes("implement") ||
        text.includes("create") || text.includes("new") || text.includes("support")) {
        category = "Feature";
    } else if (text.includes("urgent") || text.includes("asap") || text.includes("emergency") ||
        text.includes("critical") || text.includes("immediately")) {
        category = "Urgent";
    }

    // Priority detection
    let priority = "Medium";
    const highKeywords = ["urgent", "critical", "asap", "emergency", "immediately", "blocker", "important", "high priority", "crash", "bug", "broken", "fails", "failure", "error", "down", "security"];
    const lowKeywords = ["low", "minor", "cleanup", "cosmetic", "trivial", "nice to have", "optional", "later", "backlog"];

    const highCount = highKeywords.filter(kw => text.includes(kw)).length;
    const lowCount = lowKeywords.filter(kw => text.includes(kw)).length;

    if (highCount > 0 && highCount >= lowCount) {
        priority = "High";
    } else if (lowCount > 0 && lowCount >= highCount) {
        priority = "Low";
    }

    // Summary - use title or first sentence of description
    let summary = title || "";
    if (!summary && description) {
        const sentences = description.split(/[.!?]+/);
        summary = sentences[0]?.trim() || description;
        if (summary.length > 60) {
            summary = summary.substring(0, 57) + "...";
        }
    }

    return { category, priority, summary };
};

module.exports = { analyzeTask, fallbackAnalysis };