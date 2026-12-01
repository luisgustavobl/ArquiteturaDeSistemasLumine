# Container do serviço de catálogo (roda separado do site).
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY *.py .
# A hospedagem (Railway, Render...) informa a porta pela variável PORT.
CMD uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}
