from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    CarViewSet,
    DriverProfileViewSet,
    GeocodeView,
    MeView,
    RegisterView,
    ReverseGeocodeView,
    ReviewViewSet,
    RideViewSet,
    RouteView,
    TariffViewSet,
)

router = DefaultRouter()
router.register('tariffs', TariffViewSet, basename='tariff')
router.register('drivers', DriverProfileViewSet, basename='driver')
router.register('cars', CarViewSet, basename='car')
router.register('rides', RideViewSet, basename='ride')
router.register('reviews', ReviewViewSet, basename='review')

urlpatterns = [
    path('auth/register/', RegisterView.as_view(), name='register'),
    path('auth/me/', MeView.as_view(), name='me'),
    path('geocode/', GeocodeView.as_view(), name='geocode'),
    path('reverse-geocode/', ReverseGeocodeView.as_view(), name='reverse_geocode'),
    path('route/', RouteView.as_view(), name='route'),
]

urlpatterns += router.urls
