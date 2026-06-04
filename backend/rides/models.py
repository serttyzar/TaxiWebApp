from math import asin, cos, radians, sin, sqrt

from django.conf import settings
from django.db import models


# Профиль водителя: расширение стандартного User. Сам факт его наличия означает,
# что пользователь — водитель.
class DriverProfile(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    phone = models.CharField(max_length=32)
    license_number = models.CharField(max_length=32, unique=True)
    is_available = models.BooleanField(default=True)
    rating = models.DecimalField(max_digits=3, decimal_places=2, default=5)

    def __str__(self):
        return self.user.get_full_name() or self.user.username


# Машина водителя. У одного водителя может быть несколько машин.
class Car(models.Model):
    driver = models.ForeignKey(DriverProfile, on_delete=models.CASCADE, related_name='cars')
    brand = models.CharField(max_length=60)
    model = models.CharField(max_length=60)
    color = models.CharField(max_length=40)
    plate_number = models.CharField(max_length=16, unique=True)
    seats = models.PositiveSmallIntegerField(default=4)

    def __str__(self):
        return f'{self.brand} {self.model} {self.plate_number}'


# Тариф: задаёт базовую цену и стоимость километра. Эконом, Стандарт, Комфорт.
class Tariff(models.Model):
    name = models.CharField(max_length=50, unique=True)
    base_price = models.DecimalField(max_digits=8, decimal_places=2)
    price_per_km = models.DecimalField(max_digits=8, decimal_places=2)
    description = models.CharField(max_length=160, blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.name


# Поездка: ключевая сущность. Хранит координаты A/B, выбранный тариф,
# назначенного водителя (если уже принял) и текущий статус.
class Ride(models.Model):
    class Status(models.TextChoices):
        CREATED = 'created', 'Создана'
        ACCEPTED = 'accepted', 'Принята'
        IN_PROGRESS = 'in_progress', 'В пути'
        COMPLETED = 'completed', 'Завершена'
        CANCELLED = 'cancelled', 'Отменена'

    ACTIVE_STATUSES = (
        Status.CREATED,
        Status.ACCEPTED,
        Status.IN_PROGRESS,
    )

    passenger = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='rides',
    )
    driver = models.ForeignKey(
        DriverProfile,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='rides',
    )
    tariff = models.ForeignKey(Tariff, on_delete=models.PROTECT, related_name='rides')
    pickup_address = models.CharField(max_length=180)
    destination_address = models.CharField(max_length=180)
    pickup_lat = models.DecimalField(max_digits=9, decimal_places=6)
    pickup_lng = models.DecimalField(max_digits=9, decimal_places=6)
    destination_lat = models.DecimalField(max_digits=9, decimal_places=6)
    destination_lng = models.DecimalField(max_digits=9, decimal_places=6)
    distance_km = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    price = models.DecimalField(max_digits=9, decimal_places=2, default=0)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.CREATED)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # Расстояние по прямой между A и B по сложной формуле.
    def straight_distance_km(self):
        lat1, lng1 = radians(float(self.pickup_lat)), radians(float(self.pickup_lng))
        lat2, lng2 = radians(float(self.destination_lat)), radians(float(self.destination_lng))
        dlat = lat2 - lat1
        dlng = lng2 - lng1
        value = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlng / 2) ** 2
        return round(6371 * 2 * asin(sqrt(value)), 2)

    # Один раз при создании заказа фиксируем дистанцию и цену по выбранному тарифу.
    def fill_pricing(self):
        self.distance_km = self.straight_distance_km()
        self.price = round(float(self.tariff.base_price) + float(self.distance_km) * float(self.tariff.price_per_km), 2)

    def __str__(self):
        return f'{self.pickup_address} -> {self.destination_address}'


# Отзыв пассажира о поездке: оценка 1-5 и опциональный комментарий. По одному на поездку.
class Review(models.Model):
    ride = models.OneToOneField(Ride, on_delete=models.CASCADE, related_name='review')
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    rating = models.PositiveSmallIntegerField()
    comment = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'{self.rating}/5 for ride {self.ride_id}'
