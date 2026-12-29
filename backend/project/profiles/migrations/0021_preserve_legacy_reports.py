from django.db import migrations


def copy_legacy_reports(apps, schema_editor):
    db = schema_editor.connection.alias
    Legacy = apps.get_model("adminpanel", "Report")
    Report = apps.get_model("profiles", "Report")
    Review = apps.get_model("profiles", "Review")
    Offer = apps.get_model("profiles", "Offer")
    statuses = {
        "pending": "PENDING",
        "dismissed": "DISMISSED",
        "reviewed": "RESOLVED",
        "actioned": "RESOLVED",
    }
    for old in Legacy.objects.using(db).select_related("content_type").iterator():
        message = f"[Legacy report #{old.pk}] {old.reason}: {old.description}"
        if old.moderator_note:
            message += f"\nModerator note: {old.moderator_note}"
        target = None
        values = {"reported_item": "OTHER_CONTENT"}
        if old.content_type.app_label == "profiles" and old.content_type.model in (
            "review",
            "experience",
        ):
            target = (
                Review.objects.using(db)
                .filter(pk=old.object_id)
                .select_related("student")
                .first()
            )
            if target:
                values = {
                    "reported_item": "STUDENT_REVIEW",
                    "review_id": target.pk,
                    "reported_user_id": target.student.user_id,
                }
        elif (
            old.content_type.app_label == "profiles"
            and old.content_type.model == "offer"
        ):
            target = (
                Offer.objects.using(db)
                .filter(pk=old.object_id)
                .select_related("ceo")
                .first()
            )
            if target:
                values = {
                    "reported_item": "INTERNSHIP_OFFER",
                    "offer_id": target.pk,
                    "reported_user_id": target.ceo.user_id,
                }
        report, created = Report.objects.using(db).get_or_create(
            reporter_id=old.reporter_id,
            message=message,
            defaults={**values, "status": statuses.get(old.status, "RESOLVED")},
        )
        if created:
            Report.objects.using(db).filter(pk=report.pk).update(
                created_at=old.created_at
            )


class Migration(migrations.Migration):
    dependencies = [("profiles", "0020_merge_reports"), ("adminpanel", "0002_report")]
    operations = [migrations.RunPython(copy_legacy_reports, migrations.RunPython.noop)]
