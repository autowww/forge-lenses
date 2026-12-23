FROM python:3.12-slim

WORKDIR /opt/forge-lenses
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY lenses ./lenses
ENV PYTHONPATH=/opt/forge-lenses \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    LENSES_WORKSPACE_ROOT=/workspace
EXPOSE 8080
CMD ["python3", "-m", "lenses", "--host", "0.0.0.0", "--port", "8080", "--bind-all-interfaces", "--workspace-root", "/workspace"]
