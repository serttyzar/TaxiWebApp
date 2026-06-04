import { useEffect, useState } from 'react';
import { ReviewForm } from '../components/ReviewForm';
import type { UserRole } from '../api/client';
import { api, Ride } from '../api/client';

const statusNames: Record<Ride['status'], string> = {
  created: 'Создана',
  accepted: 'Принята',
  in_progress: 'В пути',
  completed: 'Завершена',
  cancelled: 'Отменена',
};

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function RidesPage({ role }: { role: UserRole | null }) {
  const [rides, setRides] = useState<Ride[]>([]);
  const [reviewing, setReviewing] = useState<number | null>(null);

  async function loadRides() {
    const response = await api.get<Ride[]>('/rides/');
    const visible = role === 'driver'
      ? response.data.filter((ride) => ride.status !== 'created')
      : response.data;
    setRides(visible);
  }

  useEffect(() => {
    loadRides();
  }, [role]);

  function onReviewSubmitted() {
    setReviewing(null);
    loadRides();
  }

  return (
    <section className="page">
      <div className="page-header">
        <span>{role === 'driver' ? 'Водитель' : 'Пассажир'}</span>
        <h1>История поездок</h1>
      </div>
      <div className="list-grid">
        {rides.map((ride) => (
          <article className="ride-card" key={ride.id}>
            <div className="ride-card-head">
              <div className="status-pill">{statusNames[ride.status]}</div>
              <span className="muted">{dateFormatter.format(new Date(ride.created_at))}</span>
            </div>
            <div className="ride-path">
              <strong>{ride.pickup_address}</strong>
              <span>{ride.destination_address}</span>
            </div>
            <dl className="summary-list">
              <div>
                <dt>Расстояние</dt>
                <dd>{ride.distance_km} км</dd>
              </div>
              <div>
                <dt>Стоимость</dt>
                <dd>{ride.price} ₽</dd>
              </div>
            </dl>
            {role === 'passenger' && ride.status === 'completed' && !ride.has_review && (
              reviewing === ride.id ? (
                <ReviewForm rideId={ride.id} onSubmitted={onReviewSubmitted} />
              ) : (
                <button className="secondary-button" type="button" onClick={() => setReviewing(ride.id)}>
                  Оценить поездку
                </button>
              )
            )}
            {role === 'passenger' && ride.status === 'completed' && ride.has_review && (
              <p className="success">Отзыв сохранён</p>
            )}
          </article>
        ))}
        {rides.length === 0 && <p className="muted">История пока пустая.</p>}
      </div>
    </section>
  );
}
