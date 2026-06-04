from django.db.models import Q
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Car, DriverProfile, Review, Ride, Tariff
from .serializers import (
    CarSerializer,
    DriverProfileSerializer,
    RegisterSerializer,
    ReviewSerializer,
    RideSerializer,
    TariffSerializer,
    UserSerializer,
)
from .services import build_route, build_straight_route, reverse_address, search_address


# Регистрация: создаёт нового пользователя-пассажира. Доступна без токена.
class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


# Кто я: фронт зовёт после логина, чтобы узнать роль (есть ли профиль водителя).
class MeView(APIView):
    def get(self, request):
        is_driver = DriverProfile.objects.filter(user=request.user).exists()
        data = UserSerializer(request.user).data
        data['is_driver'] = is_driver
        return Response(data)


# Список активных тарифов. Только чтение, без авторизации — нужен на форме заказа.
class TariffViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Tariff.objects.filter(is_active=True)
    serializer_class = TariffSerializer
    permission_classes = [permissions.AllowAny]


# Профиль водителя текущего пользователя. POST превращает пассажира в водителя.
class DriverProfileViewSet(viewsets.ModelViewSet):
    serializer_class = DriverProfileSerializer

    def get_queryset(self):
        return DriverProfile.objects.select_related('user').filter(user=self.request.user)

    def perform_create(self, serializer):
        if DriverProfile.objects.filter(user=self.request.user).exists():
            raise ValidationError('Профиль водителя уже существует.')
        serializer.save(user=self.request.user)


# Машины водителя. Привязываем к DriverProfile авторизованного пользователя.
class CarViewSet(viewsets.ModelViewSet):
    serializer_class = CarSerializer

    def get_queryset(self):
        return Car.objects.filter(driver__user=self.request.user)

    def perform_create(self, serializer):
        try:
            driver = DriverProfile.objects.get(user=self.request.user)
        except DriverProfile.DoesNotExist as error:
            raise ValidationError('Сначала заполните профиль водителя.') from error
        serializer.save(driver=driver)


# Поездки: главная сущность. CRUD + кастомные действия accept и set_status.
class RideViewSet(viewsets.ModelViewSet):
    serializer_class = RideSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        # Водитель видит свои поездки + свободные заказы; пассажир — только свои.
        user = self.request.user
        rides = Ride.objects.select_related('passenger', 'driver__user', 'tariff').order_by('-created_at')
        if DriverProfile.objects.filter(user=user).exists():
            return rides.filter(Q(driver__user=user) | Q(status=Ride.Status.CREATED))
        return rides.filter(passenger=user)

    def perform_create(self, serializer):
        # У пассажира одновременно может быть только одна активная поездка.
        has_active = Ride.objects.filter(
            passenger=self.request.user,
            status__in=Ride.ACTIVE_STATUSES,
        ).exists()
        if has_active:
            raise ValidationError('У пассажира уже есть активная поездка.')
        serializer.save(passenger=self.request.user)

    # Водитель принимает свободный заказ. Проверяем, что он действительно водитель
    # и что у него нет другой активной поездки.
    @action(detail=True, methods=['post'])
    def accept(self, request, pk=None):
        try:
            driver = DriverProfile.objects.get(user=request.user)
        except DriverProfile.DoesNotExist:
            raise PermissionDenied('Принимать заказы могут только водители.')
        ride = self.get_object()
        if ride.status != Ride.Status.CREATED:
            return Response({'detail': 'Эта поездка уже недоступна.'}, status=status.HTTP_400_BAD_REQUEST)
        if Ride.objects.filter(driver=driver, status__in=Ride.ACTIVE_STATUSES).exists():
            return Response({'detail': 'У водителя уже есть активная поездка.'}, status=status.HTTP_400_BAD_REQUEST)
        ride.driver = driver
        ride.status = Ride.Status.ACCEPTED
        ride.save(update_fields=['driver', 'status', 'updated_at'])
        return Response(self.get_serializer(ride).data)

    # Смена статуса поездки. Что можно — определяет allowed_transitions.
    @action(detail=True, methods=['post'])
    def set_status(self, request, pk=None):
        ride = self.get_object()
        new_status = request.data.get('status')
        if new_status not in allowed_transitions(request.user, ride):
            return Response(
                {'detail': 'Сейчас так нельзя изменить статус поездки.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        ride.status = new_status
        ride.save(update_fields=['status', 'updated_at'])
        return Response(self.get_serializer(ride).data)


# Какие переходы статуса доступны пользователю прямо сейчас.
# Пассажир сам отменяет заказ, водитель ведёт его по этапам, остальное запрещено.
def allowed_transitions(user, ride):
    is_passenger = ride.passenger_id == user.id
    is_driver = ride.driver is not None and ride.driver.user_id == user.id
    if is_passenger and ride.status in (Ride.Status.CREATED, Ride.Status.ACCEPTED):
        return {Ride.Status.CANCELLED}
    if is_driver and ride.status == Ride.Status.ACCEPTED:
        return {Ride.Status.IN_PROGRESS, Ride.Status.CANCELLED}
    if is_driver and ride.status == Ride.Status.IN_PROGRESS:
        return {Ride.Status.COMPLETED}
    return set()


# Отзывы. Пассажир оценивает завершённую поездку. Валидация — в сериализаторе.
class ReviewViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = ReviewSerializer

    def get_queryset(self):
        return Review.objects.select_related('ride', 'author').filter(author=self.request.user)

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)


# Подсказки адресов: проксирует запросы к Nominatim (OpenStreetMap).
class GeocodeView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        query = request.query_params.get('q', '').strip()
        if len(query) < 3:
            return Response([])
        try:
            return Response(search_address(query))
        except RuntimeError:
            return Response({'detail': 'Сервис подсказок временно недоступен.'}, status=502)


# Обратный геокодинг: координата клика → читаемый адрес.
class ReverseGeocodeView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        lat = request.query_params.get('lat')
        lng = request.query_params.get('lng')
        if not lat or not lng:
            return Response({'detail': 'Нужны координаты точки.'}, status=400)
        try:
            return Response({'label': reverse_address(lat, lng)})
        except RuntimeError:
            return Response({'label': ''})


# Маршрут между двумя точками через OSRM. Если внешний сервис недоступен —
# отдаём грубое приближение по прямой, чтобы фронт не падал.
class RouteView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        values = [
            request.query_params.get('start_lat'),
            request.query_params.get('start_lng'),
            request.query_params.get('finish_lat'),
            request.query_params.get('finish_lng'),
        ]
        if any(value is None for value in values):
            return Response({'detail': 'Нужны координаты начала и конца маршрута.'}, status=400)
        try:
            return Response(build_route(*values))
        except RuntimeError:
            return Response(build_straight_route(*values))
