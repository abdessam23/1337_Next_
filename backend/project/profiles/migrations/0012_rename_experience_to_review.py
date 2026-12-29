from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("profiles", "0011_remove_experience_category"),
    ]
    operations = [
        migrations.RenameModel(
            old_name="Experience",
            new_name="Review",
        ),
    ]
