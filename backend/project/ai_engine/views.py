import logging

from django.shortcuts import get_object_or_404
from profiles.models import Offer, OfferStatus, Review, StudentProfile
from profiles.permissions import IsStudent
from profiles.serializers import ReviewSerializer, StudentProfileSerializer
from rest_framework import generics
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .services import get_recommended_offers
from .tasks import trait_cv, trait_review


class RecommendationView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        # Temporarily use STUDENT_ID = 1 for testing if request.user is not fully linked
        student_id = request.user.studentprofile.id
        matches = get_recommended_offers(student_id=student_id)
        return Response({"matches": matches})


class RecommendationFeedbackView(APIView):
    permission_classes = (IsStudent,)

    def post(self, request, offer_id):
        offer = get_object_or_404(
            Offer,
            id=offer_id,
            status=OfferStatus.PUBLISHED,
            moderation_status=Offer.MODERATION_VISIBLE,
        )
        student = get_object_or_404(StudentProfile, user=request.user)
        student.dismissed_offers.add(offer)
        return Response(status=204)

    def delete(self, request, offer_id):
        student = get_object_or_404(StudentProfile, user=request.user)
        student.dismissed_offers.remove(offer_id)
        return Response(status=204)


class CVUploadView(APIView):
    permission_classes = (IsStudent,)
    parser_classes = (MultiPartParser, FormParser)

    def post(self, request):
        # <<<<<<< HEAD
        #         student = request.user.studentprofile
        #         uploaded_file = request.FILES.get("cv_file") or request.FILES.get("cv")
        #         if not uploaded_file:
        #             return Response({"error": "No CV file provided"}, status=400)

        #         old = student.cv_file
        #         old_name = old.name if old else None

        #         student.cv_file = uploaded_file
        #         student.save(update_fields=["cv_file"])

        #         # Delete the previous file only if a different one replaced it.
        #         if old_name and old_name != student.cv_file.name:
        #             old.delete(save=False)

        #         trait_cv.delay(student.id)
        #         return Response({"message": "CV processing in background."})
        # =======
        student = get_object_or_404(StudentProfile, user=request.user)
        uploaded_file = request.FILES.get("cv_file") or request.FILES.get("cv")

        if not uploaded_file:
            return Response({"error": "No CV file provided"}, status=400)

        serializer = StudentProfileSerializer(
            student, data={"cv_file": uploaded_file}, partial=True
        )
        serializer.is_valid(raise_exception=True)
        old_name, storage = student.cv_file.name, student.cv_file.storage
        serializer.save(cv_embedding=None)
        student.skills.remove(
            *student.skills.filter(extractedByAI=True).exclude(
                pk__in=student.manual_skills.values("pk")
            )
        )
        if old_name and old_name != student.cv_file.name:
            storage.delete(old_name)
        queued = True
        try:
            trait_cv.delay(student.id)
        except Exception:
            logging.getLogger(__name__).exception(
                "CV saved but processing could not be queued"
            )
            queued = False
        return Response({"message": "CV saved.", "processing_queued": queued})

    # >>>>>>> medel

    def delete(self, request):
        student = request.user.studentprofile
        old = student.cv_file
        if old:
            old.delete(save=False)
        student.cv_file = None
        student.cv_embedding = None  # avoid stale embedding pointing at a gone CV
        student.save(update_fields=["cv_file", "cv_embedding"])
        return Response({"message": "CV removed."})


class ExperienceCreateView(generics.CreateAPIView):
    queryset = Review.objects.filter(moderation_status="visible")
    serializer_class = ReviewSerializer
    permission_classes = (IsAuthenticated,)  # Ensure the user is logged in

    def perform_create(self, serializer):
        profile_instance = self.request.user.studentprofile

        # 2. Pass the profile instance, not the base user instance
        instance = serializer.save(student=profile_instance)

        print(f"DEBUG: perform_create is running! Experience ID: {instance.id}")

        # 3. Trigger Celery instantly
        trait_review.delay(instance.id)
