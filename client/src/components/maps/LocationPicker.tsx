import { useEffect, useRef, useState } from 'react';
import { Crosshair, MapPin, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FormField, inputBaseClasses } from '@/components/ui/FormField';
import { useTheme } from '@/context/ThemeContext';
import { apiRequest } from '@/services/apiClient';
import {
  DARK_MAP_STYLES,
  isBrowserMapsKeyConfigured,
  loadGoogleMapsApi,
  type LatLng
} from '@/utils/googleMapsLoader';

interface LocationPickerProps {
  id: string;
  label: string;
  value: string;
  coordinates?: LatLng;
  error?: string;
  helperText?: string;
  onChangeLocation: (location: string) => void;
  onChangeCoordinates: (coords: LatLng | undefined) => void;
}

const DEFAULT_CENTER: LatLng = { lat: 40.7128, lng: -74.006 };

export function LocationPicker({
  id,
  label,
  value,
  coordinates,
  error,
  helperText = 'Enter a landmark, street, or neighborhood. Optionally pin an approximate spot on the map.',
  onChangeLocation,
  onChangeCoordinates
}: LocationPickerProps) {
  const { isDark } = useTheme();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const markerRef = useRef<{ setPosition: (pos: LatLng) => void } | null>(null);
  const mapRef = useRef<{ setCenter: (pos: LatLng) => void } | null>(null);

  const [mapsStatus, setMapsStatus] = useState<'idle' | 'ready' | 'unavailable'>(() =>
    isBrowserMapsKeyConfigured() ? 'idle' : 'unavailable'
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!isBrowserMapsKeyConfigured() || !mapContainerRef.current) {
      setMapsStatus('unavailable');
      return;
    }

    let active = true;
    loadGoogleMapsApi()
      .then((maps) => {
        if (!active || !mapContainerRef.current) return;
        const center = coordinates ?? DEFAULT_CENTER;
        const map = new maps.Map(mapContainerRef.current, {
          center,
          zoom: coordinates ? 15 : 12,
          styles: isDark ? DARK_MAP_STYLES : undefined,
          disableDefaultUI: true,
          zoomControl: true
        });
        const marker = new maps.Marker({
          position: center,
          map
        });

        map.addListener('click', (e) => {
          if (!e.latLng) return;
          const next = {
            lat: Number(e.latLng.lat().toFixed(5)),
            lng: Number(e.latLng.lng().toFixed(5))
          };
          marker.setPosition(next);
          onChangeCoordinates(next);
          setStatusMessage(`Pinned coordinates: ${next.lat}, ${next.lng}`);
        });

        mapRef.current = map;
        markerRef.current = marker;
        setMapsStatus('ready');
      })
      .catch(() => {
        if (active) setMapsStatus('unavailable');
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (coordinates && mapRef.current && markerRef.current) {
      mapRef.current.setCenter(coordinates);
      markerRef.current.setPosition(coordinates);
    }
  }, [coordinates]);

  const handleFindAddress = async () => {
    if (value.trim().length < 2) {
      setStatusMessage('Enter at least 2 characters to search an address.');
      return;
    }

    setSearching(true);
    setStatusMessage(null);
    try {
      const res = await apiRequest<{
        formattedAddress: string;
        coordinates: LatLng;
      }>(`/locations/geocode?address=${encodeURIComponent(value.trim())}`);
      onChangeLocation(res.formattedAddress);
      onChangeCoordinates(res.coordinates);
      setStatusMessage(`Found location: ${res.formattedAddress}`);
    } catch (err) {
      setStatusMessage(
        err instanceof Error
          ? err.message
          : 'Address lookup is unavailable. You can still enter the location manually.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handleUseCurrentLocation = () => {
    setStatusMessage(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatusMessage('Browser location is not supported here. Please type your location.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5))
        };
        onChangeCoordinates(next);
        if (!value.trim()) {
          onChangeLocation(`Approximate area (${next.lat.toFixed(3)}, ${next.lng.toFixed(3)})`);
        }
        setStatusMessage(`Current approximate coordinates captured (${next.lat}, ${next.lng}).`);
      },
      (geoErr) => {
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setStatusMessage(
            'Location permission was denied. You can still type the place or landmark manually.'
          );
        } else {
          setStatusMessage('Unable to detect your location right now. Please enter it manually.');
        }
      }
    );
  };

  return (
    <div className="space-y-3">
      <FormField id={id} label={label} required error={error} helperText={helperText}>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <MapPin
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-accent-cyan"
              aria-hidden="true"
            />
            <input
              id={id}
              type="text"
              value={value}
              onChange={(e) => onChangeLocation(e.target.value)}
              aria-invalid={Boolean(error)}
              placeholder="e.g., Central Library, Main Street"
              className={`${inputBaseClasses} pl-9`}
            />
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isLoading={searching}
              onClick={() => void handleFindAddress()}
              leftIcon={<Search className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Find Address
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleUseCurrentLocation}
              leftIcon={<Crosshair className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Use My Location
            </Button>
          </div>
        </div>
      </FormField>

      {statusMessage && (
        <p role="status" className="text-xs font-medium text-alert-info">
          {statusMessage}
        </p>
      )}

      {coordinates && (
        <div className="flex items-center justify-between rounded-md border border-border-subtle bg-subtle px-3 py-2 text-xs text-ink-secondary">
          <span>
            Saved coordinates: <strong className="font-mono text-ink-primary">{coordinates.lat}, {coordinates.lng}</strong>
          </span>
          <button
            type="button"
            onClick={() => onChangeCoordinates(undefined)}
            className="text-xs font-medium text-alert-danger hover:underline"
          >
            Clear Pin
          </button>
        </div>
      )}

      {mapsStatus !== 'unavailable' ? (
        <div
          ref={mapContainerRef}
          aria-label="Interactive location picker map"
          className="h-56 w-full rounded-lg border border-border-subtle bg-subtle"
        />
      ) : (
        <div className="rounded-lg border border-dashed border-border-subtle bg-subtle px-4 py-3 text-xs text-ink-muted">
          Interactive map preview is offline because <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> is not configured. Manual location entry and coordinate capture still work normally.
        </div>
      )}
    </div>
  );
}
