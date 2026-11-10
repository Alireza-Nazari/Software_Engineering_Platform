# syntax=docker/dockerfile:1.19
FROM scratch
WORKDIR /app
COPY src/ ./
COPY .env.example /defaults/.env.example
