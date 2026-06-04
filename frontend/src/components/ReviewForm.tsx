import { FormEvent, useState } from 'react';
import { api } from '../api/client';

type Props = {
  rideId: number;
  onSubmitted: () => void;
};

export function ReviewForm({ rideId, onSubmitted }: Props) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.post('/reviews/', { ride: rideId, rating, comment });
      onSubmitted();
    } catch {
      setError('Не получилось сохранить отзыв.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="review-form" onSubmit={submit}>
      <h3>Оцените поездку</h3>
      <div className="rating-row">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            className={value <= rating ? 'star active' : 'star'}
            key={value}
            type="button"
            onClick={() => setRating(value)}
          >
            ★
          </button>
        ))}
      </div>
      <label>
        Комментарий (необязательно)
        <input value={comment} onChange={(event) => setComment(event.target.value)} maxLength={300} />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="primary-button" type="submit" disabled={busy}>
        {busy ? 'Отправляем...' : 'Отправить'}
      </button>
    </form>
  );
}
