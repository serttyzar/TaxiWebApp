from django.contrib.auth.models import User
from django.core.management.base import BaseCommand

from rides.models import Car, DriverProfile, Tariff


class Command(BaseCommand):
    help = 'Creates demo tariffs and users.'

    def handle(self, *args, **options):
        tariffs = [
            ('Эконом', 99, 28, 'Недорогие поездки по городу'),
            ('Стандарт', 149, 36, 'Комфортный повседневный тариф'),
            ('Комфорт', 249, 48, 'Больше места и выше класс машины'),
        ]
        for name, base_price, price_per_km, description in tariffs:
            Tariff.objects.get_or_create(
                name=name,
                defaults={
                    'base_price': base_price,
                    'price_per_km': price_per_km,
                    'description': description,
                },
            )

        passenger, _ = User.objects.get_or_create(username='student')
        passenger.set_password('pass12345')
        passenger.first_name = 'Студент'
        passenger.save()

        driver_user, _ = User.objects.get_or_create(username='driver')
        driver_user.set_password('pass12345')
        driver_user.first_name = 'Водитель'
        driver_user.save()

        driver_profile, _ = DriverProfile.objects.get_or_create(
            user=driver_user,
            defaults={
                'phone': '+79990000000',
                'license_number': 'DEMO-001',
            },
        )

        Car.objects.get_or_create(
            plate_number='А777ОЕ',
            defaults={
                'driver': driver_profile,
                'brand': 'Hyundai',
                'model': 'Solaris',
                'color': 'Серый',
                'seats': 4,
            },
        )

        self.stdout.write(self.style.SUCCESS('Demo data is ready.'))
