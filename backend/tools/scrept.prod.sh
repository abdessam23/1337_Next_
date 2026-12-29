#!/bin/bash

set -e
cd /app/backend/project

echo "Starting ........."
echo "$(pwd)"
if [ "$SERVICE" = "backend" ]; then
    echo "Applying migrations..."
    python3 manage.py migrate --noinput
    echo "Creating admin if not exists..."

    python3 manage.py shell -c "
import os
from django.contrib.auth import get_user_model

User = get_user_model()

username = os.environ['ADMIN_USERNAME']
email = os.environ['ADMIN_EMAIL']
password = os.environ['ADMIN_PASSWORD']

if not User.objects.filter(username=username).exists():
    User.objects.create_superuser(
        username=username,
        email=email,
        password=password,
        role='ADMIN'
    )
"
    echo "Starting Django Server..."
    exec gunicorn core.wsgi:application --bind 0.0.0.0:8000

elif [ "$SERVICE" = "celery" ] ; then
    echo "Starting Celery Worker..."
    exec celery -A core worker --loglevel=info --concurrency=2
else
    echo "Unknown SERVICE....."
    exit 1
fi
