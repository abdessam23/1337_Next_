import json
from asyncio.log import logger

import numpy as np
from django.conf import settings
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from google import genai
from google.genai.errors import APIError
from profiles.models import Review  # Updated to the Review model
from scipy.spatial.distance import cosine

from ..ai_utils import embed_text_data


@csrf_exempt
def rag_chatbot_view(request):
    if request.method == "POST":
        try:
            data = json.loads(request.body)
        except json.JSONDecodeError:
            return JsonResponse({"error": "Invalid JSON body"}, status=400)

        if not isinstance(data, dict):
            return JsonResponse({"error": "A JSON object is required"}, status=400)

        student_question = data.get("question", "")
        if not isinstance(student_question, str) or not student_question.strip():
            return JsonResponse({"error": "Question is required"}, status=400)

        try:
            # 1. Embed the user's question using your existing Gemini helper
            question_vector = np.array(embed_text_data(student_question))

            # 2. Fetch all reviews that have been vectorized (using your 'embeding' spelling)
            active_reviews = Review.objects.filter(moderation_status="visible").exclude(
                embeding__isnull=True
            )

            scored_reviews = []
            for review in active_reviews:
                review_vector = np.array(review.embeding)

                # SciPy returns distance. 1 - distance = similarity percentage
                similarity = 1 - cosine(question_vector, review_vector)
                match_percentage = similarity * 100

                scored_reviews.append(
                    {"content": review.content, "score": match_percentage}
                )

            # 3. Sort to get the highest matches first
            scored_reviews.sort(key=lambda x: x["score"], reverse=True)

            # 4. Check the Threshold (e.g., must be > 40% match)
            top_5 = scored_reviews[:5]
            context_text = ""

            if len(top_5) > 0 and top_5[0]["score"] >= 40.0:
                context_texts = [f"- {r['content']}" for r in top_5]
                context_text = "\n".join(context_texts)
            # rag concept
            prompt = (
                "You are an internal AI advisor for 1337 coding students.\n"
                "LANGUAGE RULE:\n"
                "- Detect the language of the Student Question (English, French, or Arabic/Darija).\n"
                "- You MUST reply in the EXACT SAME language as the Student Question (if written in French, reply in French; if written in Arabic or Moroccan Darija, reply in Arabic; if written in English, reply in English).\n"
                "- Translate any context facts naturally into the user's language without altering their meaning.\n\n"
                "BEHAVIOR RULES:\n"
                "1. Greeting: If the user is only saying hello or greeting you (e.g., 'hi', 'bonjour', 'salam', 'مرحبا'), "
                "reply in their language with a friendly welcome and ask how you can help them explore past student internship experiences.\n"
                "2. Help / Capabilities: If the user asks what they can do here (e.g., 'what can I do here?', 'que puis-je faire ici ?', 'شنو نقدر ندير هنا؟'), "
                "explain in their language that they can ask about past 1337 student internship experiences by company name, role, or tech stack.\n"
                "3. Factual Q&A: For all other questions, answer using ONLY the Context provided below.\n"
                "4. Fallback: If the Context is empty or does not contain the answer, reply in the user's language with the exact equivalent of:\n"
                '   - English: "I\'m sorry, there are no student reviews about this in the system yet."\n'
                "   - French: \"Désolé, il n'y a pas encore d'avis d'étudiants à ce sujet dans le système.\"\n"
                '   - Arabic: "عذرًا، لا توجد مراجعات من الطلاب حول هذا الموضوع في النظام حتى الآن."\n\n'
                "Do not invent information. Keep your answer professional and concise.\n\n"
                f"Context:\n{context_text}\n\n"
                f"Student Question: {student_question}"
            )

            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            response = client.models.generate_content(
                model="gemini-3.5-flash-lite",
                contents=prompt,
            )

            return JsonResponse({"answer": response.text})

        except (APIError, RuntimeError):
            logger.exception("Gemini request failed in chatbot view")
            return JsonResponse(
                {"error": "An internal server error occurred"},
                status=500,
            )
    return JsonResponse({"error": "Method not allowed. Please use POST."}, status=405)
