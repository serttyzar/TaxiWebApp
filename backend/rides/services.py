import json
from math import asin, cos, radians, sin, sqrt
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


FALLBACK_ADDRESSES = [
    {'label': 'Москва, Театральная площадь', 'lat': 55.759580, 'lng': 37.618890},
    {'label': 'Москва, Тверская улица, 7', 'lat': 55.759992, 'lng': 37.610590},
    {'label': 'Москва, Парк Горького', 'lat': 55.729854, 'lng': 37.603087},
    {'label': 'Москва, Красная площадь', 'lat': 55.753930, 'lng': 37.620795},
    {'label': 'Москва, Киевский вокзал', 'lat': 55.743930, 'lng': 37.566276},
    {'label': 'Москва, Белорусский вокзал', 'lat': 55.776389, 'lng': 37.580278},
    {'label': 'Москва, Москва-Сити', 'lat': 55.749451, 'lng': 37.542824},
]


# Тонкая обёртка над http-запросом. Если сеть/JSON упали — превращаем в RuntimeError,
# чтобы вьюхи могли отдать дружелюбный ответ или fallback.
def fetch_json(url):
    request = Request(url, headers={'User-Agent': 'churtaxi-course-project/1.0'})
    try:
        with urlopen(request, timeout=5) as response:
            return json.loads(response.read().decode('utf-8'))
    except (TimeoutError, URLError, json.JSONDecodeError) as error:
        raise RuntimeError('External map service is unavailable') from error


# Поиск адреса в Nominatim (OpenStreetMap). Если сервис недоступен —
# возвращаем подходящие адреса из захардкоженного fallback-списка.
def search_address(query):
    params = urlencode({
        'q': query,
        'format': 'json',
        'limit': 5,
        'addressdetails': 1,
        'accept-language': 'ru',
    })
    try:
        data = fetch_json(f'https://nominatim.openstreetmap.org/search?{params}')
    except RuntimeError:
        lowered_query = query.lower()
        return [
            address
            for address in FALLBACK_ADDRESSES
            if lowered_query in address['label'].lower()
        ][:5]
    return [
        {
            'label': item['display_name'],
            'lat': float(item['lat']),
            'lng': float(item['lon']),
        }
        for item in data
    ]


# Обратный геокодинг: координата -> читаемый адрес. Используется при клике по карте.
def reverse_address(lat, lng):
    params = urlencode({
        'lat': lat,
        'lon': lng,
        'format': 'json',
        'accept-language': 'ru',
    })
    data = fetch_json(f'https://nominatim.openstreetmap.org/reverse?{params}')
    return data.get('display_name', '')


# Маршрут A->B через публичный OSRM. Возвращает расстояние, время и ломаную точек.
def build_route(start_lat, start_lng, finish_lat, finish_lng):
    coords = f'{start_lng},{start_lat};{finish_lng},{finish_lat}'
    params = urlencode({
        'overview': 'full',
        'geometries': 'geojson',
    })
    data = fetch_json(f'https://router.project-osrm.org/route/v1/driving/{coords}?{params}')
    route = data['routes'][0]
    return {
        'distance_km': round(route['distance'] / 1000, 2),
        'duration_min': round(route['duration'] / 60),
        'points': [
            {'lat': lat, 'lng': lng}
            for lng, lat in route['geometry']['coordinates']
        ],
    }


# Fallback на случай, когда OSRM не отвечает: ломаная из 5 точек по прямой
# и грубая оценка времени. Чтобы UI не падал, если внешний сервис лёг.
def build_straight_route(start_lat, start_lng, finish_lat, finish_lng):
    lat1, lng1 = radians(float(start_lat)), radians(float(start_lng))
    lat2, lng2 = radians(float(finish_lat)), radians(float(finish_lng))
    dlat = lat2 - lat1
    dlng = lng2 - lng1
    value = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlng / 2) ** 2
    distance = round(6371 * 2 * asin(sqrt(value)), 2)
    start_lat = float(start_lat)
    start_lng = float(start_lng)
    finish_lat = float(finish_lat)
    finish_lng = float(finish_lng)
    middle_lat = (start_lat + finish_lat) / 2
    middle_lng = (start_lng + finish_lng) / 2

    return {
        'distance_km': round(distance * 1.22, 2),
        'duration_min': max(1, round(distance * 1.22 / 28 * 60)),
        'points': [
            {'lat': start_lat, 'lng': start_lng},
            {'lat': middle_lat, 'lng': start_lng},
            {'lat': middle_lat, 'lng': middle_lng},
            {'lat': finish_lat, 'lng': middle_lng},
            {'lat': finish_lat, 'lng': finish_lng},
        ],
    }
