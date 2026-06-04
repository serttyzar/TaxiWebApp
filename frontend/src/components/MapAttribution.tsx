import { useEffect } from 'react';
import { useMap } from 'react-leaflet';

// Подменяет стандартный префикс leaflet ("Leaflet | ❤️ Ukraine") на свой.
export function MapAttribution() {
  const map = useMap();
  useEffect(() => {
    map.attributionControl.setPrefix('🇷🇺 Гойда');
  }, [map]);
  return null;
}
