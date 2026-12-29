# from django.db import transaction
# from django.db.models.signals import post_save
# from django.dispatch import receiver
# from profiles.models import Offer
# from ai_engine.tasks import trait_offer


# @receiver(post_save, sender=Offer)
# def embed_offer_on_save(sender, instance, created, update_fields, **kwargs):
#     # Avoid infinite loop when parse_to_embed_offer saves offer_embedding
#     if update_fields and set(update_fields) == {"offer_embedding"}:
#         return

#     if created or (update_fields and "description" in update_fields):
#         # transaction.on_commit(lambda: trait_offer.delay(instance.id))
