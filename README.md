# ChurTaxi Course Project

Учебный MVP сервиса заказа такси: пассажир создаёт поездку на карте, водитель принимает свободный заказ, backend хранит пользователей, тарифы, машины, поездки и отзывы.

## Стек

- Backend: Python, Django, Django REST Framework
- Frontend: React, TypeScript, Vite
- База данных: SQLite для разработки, PostgreSQL можно подключить перед Docker
- Карта: Leaflet и OpenStreetMap
- Подсказки адресов: Nominatim
- Маршруты: OSRM

## Запуск backend

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cd backend
../.venv/bin/python manage.py migrate
../.venv/bin/python manage.py seed_demo
../.venv/bin/python manage.py runserver
```

API-документация будет доступна по адресу `http://localhost:8000/api/docs/`.

## Запуск frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend ожидает backend на `http://localhost:8000`.

Если порт `5173` занят, Vite предложит следующий свободный порт, например `5174`. Backend уже разрешает оба адреса для разработки.

Демо-пользователи после `seed_demo`:

- пассажир: `student` / `pass12345`
- водитель: `driver` / `pass12345`
