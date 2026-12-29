import logging

import numpy as np

# Import your Offer model here (adjust the path to match your app structurue)
from profiles.models import Application, Offer, OfferInteraction, StudentProfile

logger = logging.getLogger(__name__)


def calculate_cosine_similarity(vec1, vec2):
    """Calculates similarity between two vectors. Returns float between 0.0 and 1.0"""
    v1 = np.asarray(vec1, dtype=float)
    v2 = np.asarray(vec2, dtype=float)
    if v1.shape != v2.shape:
        raise ValueError("Vectors must have matching dimensions.")
    if not np.all(np.isfinite(v1)) or not np.all(np.isfinite(v2)):
        return 0.0

    norm1 = np.linalg.norm(v1)
    norm2 = np.linalg.norm(v2)
    if not np.isfinite(norm1) or not np.isfinite(norm2) or norm1 == 0 or norm2 == 0:
        return 0.0

    similarity = np.dot(v1, v2) / (norm1 * norm2)
    return float(similarity) if np.isfinite(similarity) else 0.0


def get_recommended_offers(student_id):
    """Rank published offers using a student's CV and recent behavior."""
    try:
        student = StudentProfile.objects.get(id=student_id)
        cv_vector = student.cv_embedding

        if not cv_vector:
            logger.warning(
                f"Student {student_id} has no CV vector. Aborting recommendations."
            )
            return []

        student_vector = np.asarray(cv_vector, dtype=float)
        if student_vector.ndim != 1 or not np.all(np.isfinite(student_vector)):
            logger.warning("Student %s has an invalid CV vector.", student_id)
            return []

        interactions = (
            OfferInteraction.objects.filter(
                student=student,
                offer__offer_embedding__isnull=False,
            )
            .select_related("offer")
            .order_by("-created_at", "-pk")[:10]
        )
        weighted_vectors = []
        total_weight = 0.0
        for interaction in interactions:
            vector = np.asarray(interaction.offer.offer_embedding, dtype=float)
            if vector.shape != student_vector.shape or not np.all(np.isfinite(vector)):
                continue
            weight = OfferInteraction.ACTION_WEIGHTS[interaction.action]
            weighted_vectors.append(vector * weight)
            total_weight += weight

        if total_weight:
            behavior_vector = np.sum(weighted_vectors, axis=0) / total_weight
            student_vector = 0.7 * student_vector + 0.3 * behavior_vector

        # Fetch all offers that have been vectorized
        # Replace 'Offer' with your actual model name
        offers = (
            Offer.objects.filter(
                moderation_status="visible",
                status="PUBLISHED",
            )
            .exclude(
                offer_embedding__isnull=True,
            )
            .exclude(
                id__in=student.dismissed_offers.values("id"),
            )
            .exclude(
                id__in=Application.objects.filter(student=student).values("offer_id"),
            )
        )

        matches = []

        for offer in offers:
            offer_vector = offer.offer_embedding

            # Calculate the score
            similarity = calculate_cosine_similarity(student_vector, offer_vector)

            # Convert to a clean percentage (e.g., 0.8543 -> 85.43)
            match_percentage = round(similarity * 100, 2)

            matches.append(
                {
                    "offer_id": offer.id,
                    "offer_title": offer.title,  # Adjust field names to your model
                    "score": match_percentage,
                }
            )

        # Sort matches from highest percentage to lowest
        sorted_matches = sorted(matches, key=lambda x: x["score"], reverse=True)

        # Grab the top 5 matches
        top_matches = sorted_matches[:5]

        logger.info(
            f"Generated {len(top_matches)} recommendations for Student {student_id}"
        )
        return top_matches

    except Exception:
        logger.exception(
            "Failed to generate recommendations for Student %s", student_id
        )
        return []
