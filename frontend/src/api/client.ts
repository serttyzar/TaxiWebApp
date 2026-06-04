import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthRequest = error.config?.url?.startsWith('/auth/token');
    if (error.response?.status === 401 && !isAuthRequest) {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      window.location.reload();
    }
    return Promise.reject(error);
  },
);

export type Tariff = {
  id: number;
  name: string;
  base_price: string;
  price_per_km: string;
  description: string;
};

export type CarShort = {
  brand: string;
  model: string;
  color: string;
  plate_number: string;
};

export type User = {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
};

export type Me = User & {
  is_driver: boolean;
};

export type DriverProfile = {
  id: number;
  user: User;
  phone: string;
  license_number: string;
  is_available: boolean;
  rating: string;
  car: CarShort | null;
};

export type Car = CarShort & {
  id: number;
  seats: number;
};

export type Ride = {
  id: number;
  tariff: number;
  pickup_address: string;
  destination_address: string;
  pickup_lat: string;
  pickup_lng: string;
  destination_lat: string;
  destination_lng: string;
  distance_km: string;
  price: string;
  status: 'created' | 'accepted' | 'in_progress' | 'completed' | 'cancelled';
  has_review: boolean;
  created_at: string;
  passenger: User;
  driver: DriverProfile | null;
};

export type UserRole = 'passenger' | 'driver';

export type GeoSuggestion = {
  label: string;
  lat: number;
  lng: number;
};

export type RoutePoint = {
  lat: number;
  lng: number;
};

export type RouteInfo = {
  distance_km: number;
  duration_min: number;
  points: RoutePoint[];
};
