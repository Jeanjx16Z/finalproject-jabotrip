# Build context: root repo (lihat docker-compose.yml)
FROM python:3.12-slim AS build
COPY backend/requirements.txt /tmp/requirements.txt
RUN python -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir -r /tmp/requirements.txt

FROM python:3.12-slim
ENV PATH=/opt/venv/bin:$PATH PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN useradd --system --uid 10001 app
COPY --from=build /opt/venv /opt/venv
WORKDIR /srv/backend
COPY backend/app ./app
# Path relatif ../data, ../dokumen, ../evaluation dipakai oleh app/config.py
COPY data /srv/data
COPY dokumen /srv/dokumen
COPY evaluation /srv/evaluation
USER app
EXPOSE 8000
# Satu worker: rate limit dan memori chat disimpan di memori proses
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
