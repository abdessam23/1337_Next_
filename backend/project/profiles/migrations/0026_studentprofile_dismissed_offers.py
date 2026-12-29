from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("profiles", "0025_studentprofile_manual_skills"),
    ]

    operations = [
        migrations.AddField(
            model_name="studentprofile",
            name="dismissed_offers",
            field=models.ManyToManyField(
                blank=True,
                related_name="dismissed_by_students",
                to="profiles.offer",
            ),
        ),
    ]
