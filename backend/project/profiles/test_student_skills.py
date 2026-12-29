from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from .models import Skill, StudentProfile
from .student_views import StudentCVView, StudentSkillsView

User = get_user_model()


class StudentSkillsTests(TestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = User.objects.create_user(
            username="skill_student", email="student@example.test", role="STUDENT"
        )
        self.student = StudentProfile.objects.create(user=self.user)

    def add(self, data, user=None):
        request = self.factory.post(
            "/api/profiles/student/skills/", data, format="json"
        )
        if user:
            force_authenticate(request, user=user)
        return StudentSkillsView.as_view()(request)

    def test_add_returns_profile_and_deduplicates_case_insensitively(self):
        response = self.add({"name": " ReactJS "}, self.user)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["skills"], ["ReactJS"])
        self.assertEqual(response.data["manual_skills"], ["ReactJS"])
        self.assertEqual(self.add({"name": "reactjs"}, self.user).status_code, 200)
        self.assertEqual(self.student.skills.count(), 1)

    def test_invalid_names_are_rejected(self):
        for data in ({}, {"name": "   "}, {"name": "x" * 101}):
            with self.subTest(data=data):
                self.assertEqual(self.add(data, self.user).status_code, 400)
        self.assertEqual(Skill.objects.count(), 0)

    def test_permissions_and_ownership(self):
        self.assertIn(self.add({"name": "React"}).status_code, (401, 403))
        recruiter = User.objects.create_user(
            username="skill_ceo", email="ceo@example.test", role="CEO"
        )
        self.assertEqual(self.add({"name": "React"}, recruiter).status_code, 403)
        other = StudentProfile.objects.create(
            user=User.objects.create_user(
                username="other", email="other@example.test", role="STUDENT"
            )
        )
        self.add({"name": "React", "user": other.user_id}, self.user)
        self.assertEqual(other.skills.count(), 0)
        self.assertEqual(self.student.skills.count(), 1)

    def test_manually_selected_ai_skill_survives_cv_removal_only_for_its_owner(self):
        skill = Skill.objects.create(name="Python", extractedByAI=True)
        other = StudentProfile.objects.create(
            user=User.objects.create_user(
                username="other", email="other@example.test", role="STUDENT"
            )
        )
        self.student.skills.add(skill)
        other.skills.add(skill)
        self.add({"name": "python"}, self.user)
        for actor in (self.user, other.user):
            request = self.factory.delete("/api/profiles/student/cv/")
            force_authenticate(request, user=actor)
            self.assertEqual(StudentCVView.as_view()(request).status_code, 204)
        self.assertTrue(self.student.skills.filter(pk=skill.pk).exists())
        self.assertFalse(other.skills.filter(pk=skill.pk).exists())
        skill.refresh_from_db()
        self.assertTrue(skill.extractedByAI)
