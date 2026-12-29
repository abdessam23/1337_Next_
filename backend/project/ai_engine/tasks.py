from celery import shared_task

from .services import get_recommended_offers
from .tasks_ai.task_cv import parse_and_embed_cv
from .tasks_ai.task_offer import parse_to_embed_offer
from .tasks_ai.task_review import proccess_and_embed_review


@shared_task
def trigger_recommendations(student_id):
    get_recommended_offers(student_id)


@shared_task
def trait_cv(student_id):
    success = parse_and_embed_cv(student_id)

    if success:
        # The 0.48s extraction finished! Now instantly calculate the math.
        trigger_recommendations.delay(student_id)


@shared_task
def trait_offer(id):
    return parse_to_embed_offer(id)


@shared_task
def trait_review(review_id):
    return proccess_and_embed_review(review_id)
