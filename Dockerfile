FROM node:22-bookworm-slim AS build
WORKDIR /web
COPY web/ .
RUN npm ci && npm run build
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd -m fan && mkdir /state && chown fan /state
COPY api/ api/
COPY --from=build /web/dist web/dist
ENV DIAMOND_DB=/state/pulse.sqlite OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
USER fan
EXPOSE 8000
CMD ["python","-m","uvicorn","api.app:app","--host","0.0.0.0","--port","8000"]
