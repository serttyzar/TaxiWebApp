import L from 'leaflet';
import { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, Polyline, TileLayer } from 'react-leaflet';
import { MapAttribution } from '../components/MapAttribution';
import { RideProgress } from '../components/RideProgress';
import { api, Ride, RouteInfo } from '../api/client';

const queueIcon = new L.DivIcon({
  className: 'order-map-marker',
  html: '<span></span>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const pickupIcon = new L.DivIcon({
  className: 'point-marker point-marker--pickup',
  html: '<span>A</span>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const destinationIcon = new L.DivIcon({
  className: 'point-marker point-marker--destination',
  html: '<span>B</span>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const stageHint: Record<Ride['status'], string> = {
  created: '',
  accepted: 'Поезжайте к пассажиру (точка A).',
  in_progress: 'Везёте пассажира до точки B.',
  completed: '',
  cancelled: '',
};

// Главный экран водителя: очередь свободных заказов на карте + панель управления
// активной поездкой (принять → начать → завершить).
export function DriverPage() {
  const [rides, setRides] = useState<Ride[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [route, setRoute] = useState<RouteInfo | null>(null);
  const [message, setMessage] = useState('');

  async function loadRides() {
    const response = await api.get<Ride[]>('/rides/');
    setRides(response.data);
  }

  useEffect(() => {
    loadRides();
    const timer = window.setInterval(loadRides, 5000);
    return () => window.clearInterval(timer);
  }, []);

  const availableRides = useMemo(
    () => rides.filter((ride) => ride.status === 'created'),
    [rides],
  );

  const activeRide = useMemo(
    () => rides.find((ride) => ride.status === 'accepted' || ride.status === 'in_progress') ?? null,
    [rides],
  );

  const selectedRide = useMemo(
    () => availableRides.find((ride) => ride.id === selectedId) ?? availableRides[0] ?? null,
    [availableRides, selectedId],
  );

  useEffect(() => {
    if (!activeRide) {
      setRoute(null);
      return;
    }
    api.get<RouteInfo>('/route/', {
      params: {
        start_lat: activeRide.pickup_lat,
        start_lng: activeRide.pickup_lng,
        finish_lat: activeRide.destination_lat,
        finish_lng: activeRide.destination_lng,
      },
    })
      .then((response) => setRoute(response.data))
      .catch(() => setRoute(null));
  }, [activeRide?.id]);

  async function acceptRide(id: number) {
    try {
      await api.post(`/rides/${id}/accept/`);
      setMessage('Заказ принят.');
      await loadRides();
    } catch {
      setMessage('Сначала заверши текущую поездку.');
    }
  }

  async function setRideStatus(id: number, status: string) {
    await api.post(`/rides/${id}/set_status/`, { status });
    await loadRides();
  }

  const routePositions = route?.points.map((point) => [point.lat, point.lng] as [number, number]) ?? [];
  const mapCenter: [number, number] = activeRide
    ? [Number(activeRide.pickup_lat), Number(activeRide.pickup_lng)]
    : [55.751244, 37.618423];

  return (
    <section className="driver-map-screen">
      <MapContainer
        key={activeRide ? `ride-${activeRide.id}` : 'idle'}
        center={mapCenter}
        zoom={13}
        zoomControl={false}
        scrollWheelZoom
        className="big-map"
      >
        <MapAttribution />
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {activeRide ? (
          <>
            <Marker icon={pickupIcon} position={[Number(activeRide.pickup_lat), Number(activeRide.pickup_lng)]} />
            <Marker icon={destinationIcon} position={[Number(activeRide.destination_lat), Number(activeRide.destination_lng)]} />
            {routePositions.length > 1 && (
              <Polyline pathOptions={{ color: '#8f49de', opacity: 0.95, weight: 7 }} positions={routePositions} />
            )}
          </>
        ) : (
          availableRides.map((ride) => (
            <Marker
              eventHandlers={{ click: () => setSelectedId(ride.id) }}
              icon={queueIcon}
              key={ride.id}
              position={[Number(ride.pickup_lat), Number(ride.pickup_lng)]}
            />
          ))
        )}
      </MapContainer>

      <aside className="driver-console">
        <div className="console-title">
          <span>Водитель</span>
          <h1>Работа</h1>
        </div>

        {activeRide ? (
          <section className="driver-block">
            <h2>Активный заказ</h2>
            <RideProgress status={activeRide.status} />
            <div className="ride-path">
              <strong>{activeRide.pickup_address}</strong>
              <span>{activeRide.destination_address}</span>
            </div>
            <dl className="summary-list">
              <div>
                <dt>Пассажир</dt>
                <dd>{activeRide.passenger.first_name || activeRide.passenger.username}</dd>
              </div>
              <div>
                <dt>Расстояние</dt>
                <dd>{activeRide.distance_km} км</dd>
              </div>
              <div>
                <dt>Стоимость</dt>
                <dd>{activeRide.price} ₽</dd>
              </div>
            </dl>
            {stageHint[activeRide.status] && <p className="muted">{stageHint[activeRide.status]}</p>}
            {activeRide.status === 'accepted' && (
              <button className="primary-button" type="button" onClick={() => setRideStatus(activeRide.id, 'in_progress')}>
                Начать поездку
              </button>
            )}
            {activeRide.status === 'in_progress' && (
              <button className="primary-button" type="button" onClick={() => setRideStatus(activeRide.id, 'completed')}>
                Завершить поездку
              </button>
            )}
          </section>
        ) : (
          <section className="driver-block">
            <h2>Очередь</h2>
            <div className="compact-queue">
              {availableRides.map((ride) => (
                <button
                  className={selectedRide?.id === ride.id ? 'compact-order selected' : 'compact-order'}
                  key={ride.id}
                  type="button"
                  onClick={() => setSelectedId(ride.id)}
                >
                  <strong>{ride.pickup_address}</strong>
                  <span>{ride.destination_address}</span>
                  <small>{ride.distance_km} км · {ride.price} ₽</small>
                </button>
              ))}
              {availableRides.length === 0 && <p className="muted">Новых заказов пока нет.</p>}
            </div>
            {selectedRide && (
              <button className="secondary-button" type="button" onClick={() => acceptRide(selectedRide.id)}>
                Взять выбранный заказ
              </button>
            )}
          </section>
        )}

        {message && <p className="notice">{message}</p>}
      </aside>
    </section>
  );
}
