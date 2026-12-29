import logging

import spacy
from profiles.models import Offer

from ..ai_utils import embed_text_data, matcher

logger = logging.getLogger(__name__)

nlp = spacy.load("en_core_web_sm")


def parse_to_embed_offer(offerID):
    offer = Offer.objects.get(id=offerID)

    description = offer.description + " " + offer.title
    spacy_doc = nlp(description)
    matches = matcher(spacy_doc)
    extracted_skills = set()
    for match_id, start, end in matches:
        span = spacy_doc[start:end]
        extracted_skills.add(span.text.lower())

    if not extracted_skills:
        raise ValueError("No valid ESCO skills found in this offer.")

    skills_text = ", ".join(list(extracted_skills))
    vector_array = embed_text_data(skills_text)

    offer.offer_embedding = vector_array
    offer.save(update_fields=["offer_embedding"])

    logger.info(f"The offer converted into vector successfully {offerID}")
    return True
