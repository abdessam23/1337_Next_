from django.db import migrations, models


class Migration(migrations.Migration):
    # <<<<<<< HEAD

    #     dependencies = [
    #         ('profiles', '0024_merge_20261203_1624'),
    #     ]

    #     operations = [
    #         migrations.AddField(
    #             model_name='studentprofile',
    #             name='manual_skills',
    #             field=models.ManyToManyField(blank=True, related_name='manual_students', to='profiles.skill'),
    # =======
    dependencies = [("profiles", "0024_merge_20261203_1624")]

    operations = [
        migrations.AddField(
            model_name="studentprofile",
            name="manual_skills",
            field=models.ManyToManyField(
                blank=True, related_name="manual_students", to="profiles.skill"
            ),
            # >>>>>>> test-full-pipeline
        ),
    ]
