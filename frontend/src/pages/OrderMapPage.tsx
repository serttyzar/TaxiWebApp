import L from 'leaflet';
import { X } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, Polyline, TileLayer, useMapEvents } from 'react-leaflet';
import { AddressField } from '../components/AddressField';
import { DriverCard } from '../components/DriverCard';
import { MapAttribution } from '../components/MapAttribution';
import { ReviewForm } from '../components/ReviewForm';
import { RideProgress } from '../components/RideProgress';
import { api, GeoSuggestion, Ride, RouteInfo, RoutePoint, Tariff } from '../api/client';

type Point = RoutePoint;
type PointKind = 'pickup' | 'destination';
type Place = { point: Point | null; address: string };

const activeStatuses: Ride['status'][] = ['created', 'accepted', 'in_progress'];

function letterIcon(letter: string, variant: PointKind) {
  return new L.DivIcon({
    className: `point-marker point-marker--${variant}`,
    html: `<span>${letter}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

const pickupIcon = letterIcon('A', 'pickup');
const destinationIcon = letterIcon('B', 'destination');

const defaultPickup: Place = {
  point: { lat: 55.759580, lng: 37.618890 },
  address: 'Москва, Театральная площадь',
};

function MapClickListener({ onPick }: { onPick: (point: Point) => void }) {
  useMapEvents({
    click(event) {
      onPick({ lat: event.latlng.lat, lng: event.latlng.lng });
    },
  });
  return null;
}

// Главный экран пассажира: карта, выбор точек A/B, тариф, создание заказа.
// Справа — карточка с прогрессом активной поездки, водителем и формой отзыва.
export function OrderMapPage() {
  const [pickup, setPickup] = useState<Place>(defaultPickup);
  const [destination, setDestination] = useState<Place>({ point: null, address: '' });
  const [active, setActive] = useState<PointKind>('destination');
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [tariffId, setTariffId] = useState<number | ''>('');
  const [route, setRoute] = useState<RouteInfo | null>(null);
  const [latestRide, setLatestRide] = useState<Ride | null>(null);
  const [dismissedRideId, setDismissedRideId] = useState<number | null>(() => {
    const stored = localStorage.getItem('dismissedRideId');
    return stored ? Number(stored) : null;
  });
  const [message, setMessage] = useState('');

  async function loadLatestRide() {
    const response = await api.get<Ride[]>('/rides/');
    setLatestRide(response.data[0] ?? null);
  }

  useEffect(() => {
    api.get<Tariff[]>('/tariffs/').then((response) => {
      setTariffs(response.data);
      setTariffId(response.data[0]?.id ?? '');
    });
    loadLatestRide();
    const timer = window.setInterval(loadLatestRide, 5000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!pickup.point || !destination.point) {
      setRoute(null);
      return;
    }
    api.get<RouteInfo>('/route/', {
      params: {
        start_lat: pickup.point.lat,
        start_lng: pickup.point.lng,
        finish_lat: destination.point.lat,
        finish_lng: destination.point.lng,
      },
    })
      .then((response) => setRoute(response.data))
      .catch(() => setMessage('Не удалось построить маршрут. Проверь, что backend запущен.'));
  }, [pickup.point, destination.point]);

  const selectedTariff = tariffs.find((tariff) => tariff.id === tariffId);
  const estimate = useMemo(() => {
    if (!selectedTariff || !route?.distance_km) {
      return null;
    }
    return Math.round(Number(selectedTariff.base_price) + route.distance_km * Number(selectedTariff.price_per_km));
  }, [route, selectedTariff]);

  const isActive = latestRide !== null && activeStatuses.includes(latestRide.status);
  const isFinished = latestRide !== null && (latestRide.status === 'completed' || latestRide.status === 'cancelled');
  const isDismissed = latestRide !== null && dismissedRideId === latestRide.id;

  function dismissCard() {
    if (!latestRide) {
      return;
    }
    localStorage.setItem('dismissedRideId', String(latestRide.id));
    setDismissedRideId(latestRide.id);
  }

  function updatePlace(kind: PointKind, place: Place) {
    if (kind === 'pickup') {
      setPickup(place);
    } else {
      setDestination(place);
    }
  }

  async function pickOnMap(point: Point) {
    updatePlace(active, { point, address: 'Точка на карте' });
    try {
      const response = await api.get<{ label: string }>('/reverse-geocode/', { params: { lat: point.lat, lng: point.lng } });
      updatePlace(active, { point, address: response.data.label || 'Точка на карте' });
    } catch {
      // адрес останется заглушкой — координаты уже сохранены
    }
    if (active === 'pickup') {
      setActive('destination');
    }
  }

  function pickFromSuggestion(kind: PointKind, suggestion: GeoSuggestion) {
    updatePlace(kind, { point: { lat: suggestion.lat, lng: suggestion.lng }, address: suggestion.label });
    if (kind === 'pickup') {
      setActive('destination');
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    if (!pickup.point || !destination.point || !tariffId) {
      setMessage('Заполни адреса и выбери тариф.');
      return;
    }
    try {
      await api.post('/rides/', {
        tariff: tariffId,
        pickup_address: pickup.address,
        destination_address: destination.address,
        pickup_lat: pickup.point.lat.toFixed(6),
        pickup_lng: pickup.point.lng.toFixed(6),
        destination_lat: destination.point.lat.toFixed(6),
        destination_lng: destination.point.lng.toFixed(6),
      });
      setMessage('Заказ создан.');
      await loadLatestRide();
    } catch {
      setMessage('Не получилось создать заказ. Возможно, есть незавершённая поездка.');
    }
  }

  async function cancelRide() {
    if (!latestRide) {
      return;
    }
    await api.post(`/rides/${latestRide.id}/set_status/`, { status: 'cancelled' });
    setMessage('Поездка отменена.');
    await loadLatestRide();
  }

  const routePositions = route?.points.map((point) => [point.lat, point.lng] as [number, number]) ?? [];

  return (
    <section className="order-map-screen">
      <MapContainer
        center={[55.751244, 37.618423]}
        zoom={13}
        zoomControl={false}
        scrollWheelZoom
        className="big-map"
      >
        <MapAttribution />
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <MapClickListener onPick={pickOnMap} />
        {pickup.point && <Marker icon={pickupIcon} position={[pickup.point.lat, pickup.point.lng]} />}
        {destination.point && <Marker icon={destinationIcon} position={[destination.point.lat, destination.point.lng]} />}
        {routePositions.length > 1 && (
          <Polyline pathOptions={{ color: '#8f49de', opacity: 0.95, weight: 7 }} positions={routePositions} />
        )}
      </MapContainer>

      <form className="route-console" onSubmit={submit}>
        <div className="console-title">
          <span>ChurTaxi</span>
          <h1>Построить поездку</h1>
        </div>

        <div className="point-tabs">
          <button className={active === 'pickup' ? 'active' : ''} onClick={() => setActive('pickup')} type="button">
            Откуда
          </button>
          <button className={active === 'destination' ? 'active' : ''} onClick={() => setActive('destination')} type="button">
            Куда
          </button>
        </div>

        <AddressField
          label="Откуда"
          value={pickup.address}
          active={active === 'pickup'}
          onFocus={() => setActive('pickup')}
          onType={(text) => setPickup({ point: null, address: text })}
          onSelect={(suggestion) => pickFromSuggestion('pickup', suggestion)}
        />
        <AddressField
          label="Куда"
          value={destination.address}
          active={active === 'destination'}
          onFocus={() => setActive('destination')}
          onType={(text) => setDestination({ point: null, address: text })}
          onSelect={(suggestion) => pickFromSuggestion('destination', suggestion)}
        />

        <div className="tariff-row">
          {tariffs.map((tariff) => (
            <button
              className={tariffId === tariff.id ? 'tariff-pill selected' : 'tariff-pill'}
              key={tariff.id}
              onClick={() => setTariffId(tariff.id)}
              type="button"
            >
              <strong>{tariff.name}</strong>
              <span>{Math.round(Number(tariff.base_price))} ₽ + км</span>
            </button>
          ))}
        </div>

        <div className="route-summary">
          <div>
            <span>Расстояние</span>
            <strong>{route?.distance_km ? `${route.distance_km} км` : '—'}</strong>
          </div>
          <div>
            <span>Время</span>
            <strong>{route?.duration_min ? `${route.duration_min} мин` : '—'}</strong>
          </div>
          <div>
            <span>Цена</span>
            <strong>{estimate ? `${estimate} ₽` : '—'}</strong>
          </div>
        </div>

        {message && <p className="notice">{message}</p>}
        <button className="primary-button" type="submit" disabled={isActive}>
          {isActive ? 'Есть активная поездка' : 'Создать заказ'}
        </button>
      </form>

      <aside className="ride-status-card">
        {latestRide && !isDismissed ? (
          <>
            <div className="ride-status-head">
              <h2>Поездка</h2>
              {isFinished && (
                <button className="icon-button icon-button--small" type="button" title="Скрыть" onClick={dismissCard}>
                  <X size={16} />
                </button>
              )}
            </div>
            <RideProgress status={latestRide.status} />
            <div className="ride-path">
              <strong>{latestRide.pickup_address}</strong>
              <span>{latestRide.destination_address}</span>
            </div>
            <dl className="summary-list">
              <div>
                <dt>Расстояние</dt>
                <dd>{latestRide.distance_km} км</dd>
              </div>
              <div>
                <dt>Цена</dt>
                <dd>{latestRide.price} ₽</dd>
              </div>
            </dl>
            {latestRide.driver && <DriverCard driver={latestRide.driver} />}
            {(latestRide.status === 'created' || latestRide.status === 'accepted') && (
              <button className="secondary-button" type="button" onClick={cancelRide}>Отменить</button>
            )}
            {latestRide.status === 'completed' && !latestRide.has_review && (
              <ReviewForm rideId={latestRide.id} onSubmitted={loadLatestRide} />
            )}
            {latestRide.status === 'completed' && latestRide.has_review && (
              <p className="success">Спасибо за отзыв!</p>
            )}
          </>
        ) : (
          <>
            <h2>Текущая поездка</h2>
            <p className="muted">После создания заказа здесь появится её статус.</p>
          </>
        )}
      </aside>
    </section>
  );
}
