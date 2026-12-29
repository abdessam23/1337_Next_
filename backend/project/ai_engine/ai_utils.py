import json
import logging
import os

import spacy
from django.conf import settings
from google import genai
from spacy.matcher import PhraseMatcher

logger = logging.getLogger(__name__)


nlp = spacy.load("en_core_web_sm")

logger.info("Loading spaCy model and ESCO dictionary into RAM...")
nlp = spacy.load("en_core_web_sm")
matcher = PhraseMatcher(
    nlp.vocab, attr="LOWER"
)  # Ignores uppercase/lowercase differences

# Construct path to your ESCO JSON file
json_path = os.path.join(settings.BASE_DIR, "ai_engine", "tech_skills.json")

try:
    with open(json_path, "r", encoding="utf-8") as f:
        TECH_DICTIONARY = json.load(f)
except FileNotFoundError:
    logger.warning("ESCO JSON not found. Using fallback dictionary.")
    TECH_DICTIONARY = ["python", "django", "docker", "aws", "c++", "linux", "nginx"]

# Load dictionary into the high-speed C++ matcher using parallel piping
patterns = list(nlp.pipe(TECH_DICTIONARY))
matcher.add("VALID_SKILLS", patterns)
logger.info("Matcher ready.")


def embed_text_data(text: str) -> list:
    if not text:
        return []

    try:
        client = genai.Client()
        response = client.models.embed_content(
            model="gemini-embedding-001",
            contents=text,
        )
        # Extract the float array from the Gemini response object
        return response.embeddings[0].values
    except Exception as e:
        logger.error(f"Gemini Embedding failed: {e!s}")
        # Raise the error so Celery knows the task failed and can retry
        raise
