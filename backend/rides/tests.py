from decimal import Decimal

from django.contrib.auth.models import User
from rest_framework.test import APITestCase

from .models import DriverProfile, Review, Ride, Tariff


class RideApiTests(APITestCase):
    def setUp(self):
        self.passenger = User.objects.create_user(username='passenger', password='pass12345')
        self.driver_user = User.objects.create_user(username='driver', password='pass12345')
        self.driver = DriverProfile.objects.create(
            user=self.driver_user,
            phone='+79990000000',
            license_number='DRV-001',
        )
        self.tariff = Tariff.objects.create(
            name='Стандарт',
            base_price=Decimal('120.00'),
            price_per_km=Decimal('35.00'),
        )

    def make_ride(self, **overrides):
        defaults = dict(
            passenger=self.passenger,
            tariff=self.tariff,
            pickup_address='Точка А',
            destination_address='Точка Б',
            pickup_lat='55.750000',
            pickup_lng='37.610000',
            destination_lat='55.760000',
            destination_lng='37.620000',
        )
        defaults.update(overrides)
        return Ride.objects.create(**defaults)

    def test_create_ride_calculates_distance_and_price(self):
        self.client.force_authenticate(self.passenger)

        response = self.client.post('/api/rides/', {
            'tariff': self.tariff.id,
            'pickup_address': 'Парк Горького',
            'destination_address': 'Кремль',
            'pickup_lat': '55.729854',
            'pickup_lng': '37.603087',
            'destination_lat': '55.752023',
            'destination_lng': '37.617499',
        })

        self.assertEqual(response.status_code, 201)
        ride = Ride.objects.get()
        self.assertGreater(ride.distance_km, 0)
        self.assertGreater(ride.price, self.tariff.base_price)

    def test_anonymous_cannot_list_rides(self):
        response = self.client.get('/api/rides/')
        self.assertEqual(response.status_code, 401)

    def test_driver_can_accept_created_ride(self):
        ride = self.make_ride()
        self.client.force_authenticate(self.driver_user)

        response = self.client.post(f'/api/rides/{ride.id}/accept/')

        self.assertEqual(response.status_code, 200)
        ride.refresh_from_db()
        self.assertEqual(ride.driver, self.driver)
        self.assertEqual(ride.status, Ride.Status.ACCEPTED)

    def test_passenger_cannot_accept_ride(self):
        ride = self.make_ride()
        self.client.force_authenticate(self.passenger)

        response = self.client.post(f'/api/rides/{ride.id}/accept/')

        self.assertEqual(response.status_code, 403)

    def test_passenger_cannot_create_second_active_ride(self):
        self.make_ride()
        self.client.force_authenticate(self.passenger)

        response = self.client.post('/api/rides/', {
            'tariff': self.tariff.id,
            'pickup_address': 'Парк Горького',
            'destination_address': 'Кремль',
            'pickup_lat': '55.729854',
            'pickup_lng': '37.603087',
            'destination_lat': '55.752023',
            'destination_lng': '37.617499',
        })

        self.assertEqual(response.status_code, 400)

    def test_driver_cannot_accept_second_active_ride(self):
        first_ride = self.make_ride(driver=self.driver, status=Ride.Status.ACCEPTED)
        second_passenger = User.objects.create_user(username='passenger2', password='pass12345')
        second_ride = self.make_ride(passenger=second_passenger)
        self.client.force_authenticate(self.driver_user)

        response = self.client.post(f'/api/rides/{second_ride.id}/accept/')

        self.assertEqual(response.status_code, 400)
        first_ride.refresh_from_db()
        self.assertEqual(first_ride.status, Ride.Status.ACCEPTED)

    def test_passenger_can_cancel_own_ride(self):
        ride = self.make_ride()
        self.client.force_authenticate(self.passenger)

        response = self.client.post(f'/api/rides/{ride.id}/set_status/', {'status': 'cancelled'})

        self.assertEqual(response.status_code, 200)
        ride.refresh_from_db()
        self.assertEqual(ride.status, Ride.Status.CANCELLED)

    def test_passenger_cannot_start_ride(self):
        ride = self.make_ride(driver=self.driver, status=Ride.Status.ACCEPTED)
        self.client.force_authenticate(self.passenger)

        response = self.client.post(f'/api/rides/{ride.id}/set_status/', {'status': 'in_progress'})

        self.assertEqual(response.status_code, 400)
        ride.refresh_from_db()
        self.assertEqual(ride.status, Ride.Status.ACCEPTED)

    def test_driver_progresses_ride_through_statuses(self):
        ride = self.make_ride(driver=self.driver, status=Ride.Status.ACCEPTED)
        self.client.force_authenticate(self.driver_user)

        start = self.client.post(f'/api/rides/{ride.id}/set_status/', {'status': 'in_progress'})
        finish = self.client.post(f'/api/rides/{ride.id}/set_status/', {'status': 'completed'})

        self.assertEqual(start.status_code, 200)
        self.assertEqual(finish.status_code, 200)
        ride.refresh_from_db()
        self.assertEqual(ride.status, Ride.Status.COMPLETED)


class ReviewApiTests(APITestCase):
    def setUp(self):
        self.passenger = User.objects.create_user(username='passenger', password='pass12345')
        self.driver_user = User.objects.create_user(username='driver', password='pass12345')
        self.driver = DriverProfile.objects.create(
            user=self.driver_user,
            phone='+79990000000',
            license_number='DRV-001',
        )
        self.tariff = Tariff.objects.create(
            name='Стандарт',
            base_price=Decimal('120.00'),
            price_per_km=Decimal('35.00'),
        )
        self.ride = Ride.objects.create(
            passenger=self.passenger,
            driver=self.driver,
            tariff=self.tariff,
            status=Ride.Status.COMPLETED,
            pickup_address='Точка А',
            destination_address='Точка Б',
            pickup_lat='55.750000',
            pickup_lng='37.610000',
            destination_lat='55.760000',
            destination_lng='37.620000',
        )

    def test_passenger_reviews_completed_ride(self):
        self.client.force_authenticate(self.passenger)

        response = self.client.post('/api/reviews/', {
            'ride': self.ride.id,
            'rating': 5,
            'comment': 'Хорошо',
        })

        self.assertEqual(response.status_code, 201)
        self.assertTrue(Review.objects.filter(ride=self.ride, author=self.passenger).exists())

    def test_cannot_review_unfinished_ride(self):
        self.ride.status = Ride.Status.IN_PROGRESS
        self.ride.save(update_fields=['status'])
        self.client.force_authenticate(self.passenger)

        response = self.client.post('/api/reviews/', {'ride': self.ride.id, 'rating': 4})

        self.assertEqual(response.status_code, 400)

    def test_only_passenger_can_review(self):
        self.client.force_authenticate(self.driver_user)

        response = self.client.post('/api/reviews/', {'ride': self.ride.id, 'rating': 4})

        self.assertEqual(response.status_code, 400)
