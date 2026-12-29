import logging

from profiles.models import Review

from ..ai_utils import embed_text_data

logger = logging.getLogger(__name__)


def proccess_and_embed_review(review_id):
    """
    for celery task : we need to embed posts and reviews of students into vectors
    we prepare them for chatbot and rag module
    """
    review = Review.objects.get(id=review_id)
    raw_text_review = review.company + " " + review.content

    vector_review = embed_text_data(raw_text_review)
    review.embeding = vector_review
    review.save(update_fields=["embeding"])
    logger.info("Review %s successfully vectorized.", review_id)
    return True
