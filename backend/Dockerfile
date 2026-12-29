FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE 1
ENV PYTHONUNBUFFERED 1
RUN apt-get update && apt-get install -y \
    pkg-config \
    default-libmysqlclient-dev \
    gcc \
    && rm -rf /var/lib/apt/lists/*
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
WORKDIR /app
COPY requirements.txt  .
RUN pip install -r requirements.txt \
    && python -m spacy download en_core_web_sm
COPY tools/scrept.sh /scrept.sh
RUN chmod +x /scrept.sh
ENTRYPOINT [ "/scrept.sh" ]

