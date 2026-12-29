from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("profiles", "0021_preserve_legacy_reports")]
    operations = [
        migrations.AlterField(
            model_name="review", name="company", field=models.CharField(max_length=80)
        )
    ]
