# Мессенджер для абитуриентов БГТУ

Web-приложение (SPA) для обмена сообщениями между **абитуриентами** и **инструкторами**.

## Быстрый старт (Docker)

1. Создайте файл `.env` рядом с `docker-compose.yml` (можно из `.env.example`).
2. Запустите:

```bash
docker compose up --build
```

3. Откройте в браузере:
- Frontend + Nginx: `http://localhost:8081`
- Backend health: `http://localhost:8081/api/health`
- MinIO console: `http://localhost:9101`

## Структура

- `backend/` — Node.js + Express + Sequelize + JWT + WebSocket
- `frontend/` — React SPA (Vite) + Tailwind
- `infra/nginx/` — reverse proxy + статика

