import logging

import pymupdf as fitz
import spacy
from django.db import transaction
from profiles.models import Skill, StudentProfile

from ..ai_utils import embed_text_data, matcher

logger = logging.getLogger(__name__)
nlp = spacy.load("en_core_web_sm")


def parse_and_embed_cv(student_id):
    """Celery Task: Orchestrates the CV pipeline for a student."""
    student = StudentProfile.objects.get(id=student_id)

    pdf_path = student.cv_file.path
    with fitz.open(pdf_path) as doc:
        raw_text = " ".join([page.get_text() for page in doc])
    spacy_doc = nlp(raw_text)
    matches = matcher(spacy_doc)

    extracted_skills = set()
    for match_id, start, end in matches:
        span = spacy_doc[start:end]
        extracted_skills.add(span.text.lower())

    if not extracted_skills:
        raise ValueError("No valid ESCO skills found in this CV.")

    # Embed before changing stored skills. A failed job preserves the prior state.
    vector_array = embed_text_data(", ".join(extracted_skills))
    original_cv = student.cv_file.name

    # 3. Safe Database Transaction
    with transaction.atomic():
        student = StudentProfile.objects.select_for_update().get(pk=student_id)
        if student.cv_file.name != original_cv:
            return False  # A replaced or removed CV must not receive stale results.
        student.skills.remove(
            *student.skills.filter(extractedByAI=True).exclude(
                pk__in=student.manual_skills.values("pk")
            )
        )
        for skill_name in extracted_skills:
            skill_obj, _ = Skill.objects.get_or_create(
                name=skill_name, defaults={"extractedByAI": True}
            )
            student.skills.add(skill_obj)

        student.cv_embedding = vector_array
        student.save(update_fields=["cv_embedding"])

    logger.info(f"Successfully vectorized CV for Student {student_id}")
    return True
