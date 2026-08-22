# =============================================
# TeamPulse AI Service
# FastAPI app with zero-shot classification
# for task category, priority, and summary
# =============================================

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import re
import os

app = FastAPI(title="TeamPulse AI Service", version="1.0.0")

# ---------------------------------------------
# Pydantic models for request/response
# ---------------------------------------------

class AnalyzeRequest(BaseModel):
    description: str
    title: str = ""

class AnalyzeResponse(BaseModel):
    category: str
    priority: str
    summary: str

class CategoryResponse(BaseModel):
    category: str

class PriorityResponse(BaseModel):
    priority: str

# ---------------------------------------------
# AI Model Initialization
# ---------------------------------------------

# Zero-shot classification model (HuggingFace facebook/bart-large-mnli)
# Returns "unavailable" gracefully if model can't load (e.g., no torch/GPU)
classifier = None
MODEL_NAME = "facebook/bart-large-mnli"
CANDIDATE_LABELS = ["Bug", "Feature", "Urgent", "Task"]

def load_classifier():
    """Lazily import transformers/torch and load the model on first use.
    Falls back to 'unavailable' (keyword-based logic) if they are not installed."""
    global classifier
    if classifier is not None:
        return classifier
    try:
        from transformers import pipeline  # imported lazily so the service runs without torch
        classifier = pipeline(
            "zero-shot-classification",
            model=MODEL_NAME,
            device=-1  # CPU-only; set to 0 for GPU
        )
        return classifier
    except Exception as e:
        print(f"⚠️  Could not load HuggingFace model: {e}")
        classifier = "unavailable"
        return classifier

# ---------------------------------------------
# Rule-based priority logic
# --------------------------------s-----------

HIGH_PRIORITY_KEYWORDS = [
    "urgent", "critical", "asap", "emergency", "immediately",
    "blocker", "important", "high priority", "crash", "bug",
    "broken", "fails", "failure", "error", "down", "security"
]

MEDIUM_PRIORITY_KEYWORDS = [
    "medium", "normal", "routine", "standard",
    "improve", "enhancement", "refactor", "update"
]

LOW_PRIORITY_KEYWORDS = [
    "low", "minor", "cleanup", "cosmetic", "trivial",
    "nice to have", "optional", "later", "backlog"
]

def predict_priority(text: str) -> str:
    """Rule-based priority prediction from keywords in the description."""
    text_lower = text.lower()

    high_count = sum(1 for kw in HIGH_PRIORITY_KEYWORDS if kw in text_lower)
    medium_count = sum(1 for kw in MEDIUM_PRIORITY_KEYWORDS if kw in text_lower)
    low_count = sum(1 for kw in LOW_PRIORITY_KEYWORDS if kw in text_lower)

    if high_count > 0 and high_count >= medium_count and high_count >= low_count:
        return "High"
    elif low_count > 0 and low_count >= medium_count:
        return "Low"
    elif medium_count > 0:
        return "Medium"
    else:
        # Default: medium priority for ambiguous text
        return "Medium"

# ---------------------------------------------
# AI-based category prediction (zero-shot)
# ---------------------------------------------

def predict_category(text: str) -> str:
    """Use HuggingFace zero-shot classification to predict category.
    Falls back to keyword-based logic if model is unavailable."""
    clf = load_classifier()

    if clf == "unavailable" or clf is None:
        return predict_category_fallback(text)

    try:
        result = clf(text, CANDIDATE_LABELS)
        return result["labels"][0]  # top predicted label
    except Exception as e:
        print(f"⚠️  Zero-shot classification failed: {e}")
        return predict_category_fallback(text)

def predict_category_fallback(text: str) -> str:
    """Keyword-based fallback for category prediction."""
    text_lower = text.lower()

    bug_keywords = ["bug", "error", "fix", "broken", "crash", "fail", "broken"]
    feature_keywords = ["feature", "add", "implement", "create", "new", "support"]
    urgent_keywords = ["urgent", "asap", "emergency", "critical", "immediately"]

    if any(kw in text_lower for kw in urgent_keywords):
        return "Urgent"
    elif any(kw in text_lower for kw in bug_keywords):
        return "Bug"
    elif any(kw in text_lower for kw in feature_keywords):
        return "Feature"
    else:
        return "Task"

# ---------------------------------------------
# Summary generation
# ---------------------------------------------

def generate_summary(text: str, title: str = "") -> str:
    """Generate a short summary from the task description.
    Uses first sentence + keyword extraction approach."""
    # Clean up whitespace
    text = re.sub(r'\s+', ' ', text).strip()

    # If title exists and is descriptive, use it
    if title and len(title.strip()) > 5:
        return title.strip()

    # Extract first sentence
    sentences = re.split(r'[.!?]+', text)
    first_sentence = sentences[0].strip() if sentences else text

    # Truncate to ~60 chars
    if len(first_sentence) > 60:
        summary = first_sentence[:57] + "..."
    else:
        summary = first_sentence

    if not summary:
        summary = text[:60] + "..." if len(text) > 60 else text

    return summary

# ---------------------------------------------
# Routes
# ---------------------------------------------

@app.get("/")
async def root():
    return {"message": "TeamPulse AI Service — Running 🚀"}

@app.get("/health")
async def health_check():
    return {"status": "healthy", "model_loaded": classifier != "unavailable"}

@app.post("/analyze", response_model=AnalyzeResponse)
async def analyze_task(request: AnalyzeRequest):
    """Analyze a task and return category, priority, and summary."""
    try:
        # Combine title and description for analysis
        full_text = f"{request.title} {request.description}".strip()
        if not full_text:
            full_text = request.description

        # Predict category (AI zero-shot or fallback)
        category = predict_category(full_text)

        # Predict priority (rule-based)
        priority = predict_priority(full_text)

        # Generate summary
        summary = generate_summary(request.description, request.title)

        return AnalyzeResponse(
            category=category,
            priority=priority,
            summary=summary
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/analyze/category", response_model=CategoryResponse)
async def analyze_category(request: AnalyzeRequest):
    """Analyze only the category of a task."""
    try:
        full_text = f"{request.title} {request.description}".strip()
        category = predict_category(full_text)
        return CategoryResponse(category=category)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/analyze/priority", response_model=PriorityResponse)
async def analyze_priority(request: AnalyzeRequest):
    """Analyze only the priority of a task."""
    try:
        full_text = f"{request.title} {request.description}".strip()
        priority = predict_priority(full_text)
        return PriorityResponse(priority=priority)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
