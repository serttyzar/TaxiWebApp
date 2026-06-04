import { useEffect, useState } from 'react';
import { api, GeoSuggestion } from '../api/client';

type Props = {
  label: string;
  value: string;
  active: boolean;
  onFocus: () => void;
  onType: (text: string) => void;
  onSelect: (suggestion: GeoSuggestion) => void;
};

export function AddressField({ label, value, active, onFocus, onType, onSelect }: Props) {
  const [suggestions, setSuggestions] = useState<GeoSuggestion[]>([]);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    if (!typing || !active || value.trim().length < 3) {
      setSuggestions([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      const response = await api.get<GeoSuggestion[]>('/geocode/', { params: { q: value } });
      setSuggestions(response.data);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [typing, active, value]);

  const showSuggestions = typing && active && suggestions.length > 0;

  return (
    <label className={`address-field ${active ? 'active' : ''}`}>
      <span>{label}</span>
      <input
        value={value}
        onFocus={onFocus}
        placeholder={label === 'Откуда' ? 'Адрес подачи' : 'Адрес назначения'}
        onChange={(event) => {
          setTyping(true);
          onType(event.target.value);
        }}
      />
      {showSuggestions && (
        <div className="suggestions">
          {suggestions.map((suggestion) => (
            <button
              key={`${suggestion.lat}-${suggestion.lng}`}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setTyping(false);
                setSuggestions([]);
                onSelect(suggestion);
              }}
            >
              {suggestion.label}
            </button>
          ))}
        </div>
      )}
    </label>
  );
}
