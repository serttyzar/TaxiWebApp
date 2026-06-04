import type { Ride } from '../api/client';

const steps: { status: Ride['status']; label: string }[] = [
  { status: 'created', label: 'Создан' },
  { status: 'accepted', label: 'Принят' },
  { status: 'in_progress', label: 'В пути' },
  { status: 'completed', label: 'Завершён' },
];

export function RideProgress({ status }: { status: Ride['status'] }) {
  if (status === 'cancelled') {
    return <div className="status-pill status-pill--warning">Поездка отменена</div>;
  }

  const currentIndex = steps.findIndex((step) => step.status === status);

  return (
    <ol className="ride-progress">
      {steps.map((step, index) => (
        <li
          className={index < currentIndex ? 'done' : index === currentIndex ? 'current' : ''}
          key={step.status}
        >
          <span className="dot">{index + 1}</span>
          <span>{step.label}</span>
        </li>
      ))}
    </ol>
  );
}
