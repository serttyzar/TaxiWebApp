import type { DriverProfile } from '../api/client';

export function DriverCard({ driver }: { driver: DriverProfile }) {
  const name = driver.user.first_name || driver.user.username;
  const initial = (name[0] || 'В').toUpperCase();
  const car = driver.car;

  return (
    <div className="driver-card">
      <div className="avatar">{initial}</div>
      <div className="driver-card-body">
        <div className="driver-card-head">
          <strong>{name}</strong>
          <span>★ {Number(driver.rating).toFixed(1)}</span>
        </div>
        <p className="muted">{driver.phone}</p>
        {car ? (
          <p>{car.brand} {car.model}, {car.color.toLowerCase()} · <strong>{car.plate_number}</strong></p>
        ) : (
          <p className="muted">Машина не указана</p>
        )}
      </div>
    </div>
  );
}
