from django.contrib.auth.models import User
from rest_framework import serializers

from .models import Car, DriverProfile, Review, Ride, Tariff


# Публичные данные пользователя (без пароля и служебных полей).
class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'first_name', 'last_name', 'email')


# Регистрация: принимает пароль write-only и хеширует его перед сохранением.
class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = ('id', 'username', 'first_name', 'last_name', 'email', 'password')

    def create(self, validated_data):
        password = validated_data.pop('password')
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user


# Профиль водителя + его первая машина (нужна пассажиру в карточке поездки).
class DriverProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    car = serializers.SerializerMethodField()

    class Meta:
        model = DriverProfile
        fields = ('id', 'user', 'phone', 'license_number', 'is_available', 'rating', 'car')
        read_only_fields = ('rating', 'car')

    def get_car(self, profile):
        car = profile.cars.first()
        if not car:
            return None
        return {
            'brand': car.brand,
            'model': car.model,
            'color': car.color,
            'plate_number': car.plate_number,
        }


class CarSerializer(serializers.ModelSerializer):
    class Meta:
        model = Car
        fields = ('id', 'driver', 'brand', 'model', 'color', 'plate_number', 'seats')
        read_only_fields = ('driver',)


class TariffSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tariff
        fields = ('id', 'name', 'base_price', 'price_per_km', 'description', 'is_active')


# Поездка целиком: с пассажиром, водителем (если назначен) и флагом наличия отзыва.
# При создании сам считает расстояние и цену через ride.fill_pricing().
class RideSerializer(serializers.ModelSerializer):
    passenger = UserSerializer(read_only=True)
    driver = DriverProfileSerializer(read_only=True)
    has_review = serializers.SerializerMethodField()

    class Meta:
        model = Ride
        fields = (
            'id',
            'passenger',
            'driver',
            'tariff',
            'pickup_address',
            'destination_address',
            'pickup_lat',
            'pickup_lng',
            'destination_lat',
            'destination_lng',
            'distance_km',
            'price',
            'status',
            'has_review',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('distance_km', 'price', 'status', 'has_review', 'created_at', 'updated_at')

    def get_has_review(self, ride):
        return hasattr(ride, 'review')

    def create(self, validated_data):
        ride = Ride(**validated_data)
        ride.fill_pricing()
        ride.save()
        return ride


# Отзыв на поездку. Главная логика в validate(): только пассажир, только completed, только один.
class ReviewSerializer(serializers.ModelSerializer):
    author = UserSerializer(read_only=True)

    class Meta:
        model = Review
        fields = ('id', 'ride', 'author', 'rating', 'comment', 'created_at')
        read_only_fields = ('created_at',)

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError('Оценка должна быть от 1 до 5.')
        return value

    def validate(self, attrs):
        ride = attrs['ride']
        user = self.context['request'].user
        if ride.passenger_id != user.id:
            raise serializers.ValidationError('Отзыв оставляет только пассажир этой поездки.')
        if ride.status != Ride.Status.COMPLETED:
            raise serializers.ValidationError('Отзыв доступен после завершения поездки.')
        if hasattr(ride, 'review'):
            raise serializers.ValidationError('Отзыв на эту поездку уже есть.')
        return attrs
