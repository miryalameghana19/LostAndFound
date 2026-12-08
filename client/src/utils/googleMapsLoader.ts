export interface LatLng {
  lat: number;
  lng: number;
}

export interface GoogleMapsNamespace {
  Map: new (el: HTMLElement, opts: Record<string, unknown>) => {
    addListener: (
      event: string,
      cb: (e: { latLng?: { lat(): number; lng(): number } }) => void
    ) => void;
    setCenter: (pos: LatLng) => void;
  };
  Marker: new (opts: Record<string, unknown>) => {
    setPosition: (pos: LatLng) => void;
    setMap: (map: unknown) => void;
    addListener: (event: string, cb: () => void) => void;
  };
  InfoWindow: new (opts?: Record<string, unknown>) => {
    open: (map: unknown, anchor?: unknown) => void;
  };
}

export const DARK_MAP_STYLES = [
  { elementType: 'geometry', stylers: [{ color: '#0b1024' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0b1024' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#050712' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#38bdf8' }] }
];

export function isBrowserMapsKeyConfigured(): boolean {
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? '';
  if (!key) return false;
  return !/^(your_|replace_with_|placeholder|<)/i.test(key);
}

let loaderPromise: Promise<GoogleMapsNamespace> | null = null;

export function resetGoogleMapsLoaderForTests(): void {
  loaderPromise = null;
}

export function loadGoogleMapsApi(): Promise<GoogleMapsNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Maps can only load in a browser environment.'));
  }

  if (window.google?.maps) {
    return Promise.resolve(window.google.maps);
  }

  if (!isBrowserMapsKeyConfigured()) {
    return Promise.reject(
      new Error('Google Maps browser API key (VITE_GOOGLE_MAPS_API_KEY) is not configured.')
    );
  }

  if (loaderPromise) {
    return loaderPromise;
  }

  loaderPromise = new Promise((resolve, reject) => {
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY!.trim();
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
    script.async = true;
    script.defer = true;

    script.onload = () => {
      if (window.google?.maps) {
        resolve(window.google.maps);
      } else {
        loaderPromise = null;
        reject(new Error('Google Maps script loaded without initializing google.maps.'));
      }
    };

    script.onerror = () => {
      loaderPromise = null;
      reject(new Error('Unable to load Google Maps script.'));
    };

    document.head.appendChild(script);
  });

  return loaderPromise;
}

declare global {
  interface Window {
    google?: {
      maps?: GoogleMapsNamespace;
    };
  }
}
