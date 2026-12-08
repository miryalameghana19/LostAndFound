import { useEffect, useRef, useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useTheme } from '@/context/ThemeContext';
import { apiRequest } from '@/services/apiClient';
import {
  DARK_MAP_STYLES,
  isBrowserMapsKeyConfigured,
  loadGoogleMapsApi
} from '@/utils/googleMapsLoader';

export interface NearbyMapItem {
  id: string;
  reportType: 'lost' | 'found';
  itemName: string;
  category: string;
  approximateLocation: string;
  coordinates: { lat: number; lng: number };
  isOwnReport: boolean;
  distanceKm?: number;
  dateReported: string;
}

export function NearbyItemsMap() {
  const { isDark } = useTheme();
  const mapRef = useRef<HTMLDivElement | null>(null);
  const [items, setItems] = useState<NearbyMapItem[]>([]);
  const [privacyNotice, setPrivacyNotice] = useState(
    'Approximate neighborhood areas are shown to protect personal privacy.'
  );
  const [mapsReady, setMapsReady] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest<{ items: NearbyMapItem[]; privacyNotice?: string }>('/locations/nearby-items')
      .then((res) => {
        if (!active) return;
        setItems(res.items ?? []);
        if (res.privacyNotice) setPrivacyNotice(res.privacyNotice);
      })
      .catch(() => {
        if (active) setItems([]);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isBrowserMapsKeyConfigured() || !mapRef.current || items.length === 0) {
      setMapsReady(false);
      return;
    }

    let active = true;
    loadGoogleMapsApi()
      .then((maps) => {
        if (!active || !mapRef.current) return;
        const center = items[0].coordinates;
        const map = new maps.Map(mapRef.current, {
          center,
          zoom: 12,
          styles: isDark ? DARK_MAP_STYLES : undefined,
          disableDefaultUI: true,
          zoomControl: true
        });

        items.forEach((pin) => {
          const marker = new maps.Marker({
            position: pin.coordinates,
            map,
            title: `${pin.reportType.toUpperCase()}: ${pin.itemName}`
          });
          const info = new maps.InfoWindow({
            content: `<div style="color:#0f172a;font-size:12px;"><strong>${pin.itemName}</strong><br/>${pin.approximateLocation}</div>`
          });
          marker.addListener('click', () => info.open(map, marker));
        });
        setMapsReady(true);
      })
      .catch(() => {
        if (active) setMapsReady(false);
      });

    return () => {
      active = false;
    };
  }, [items]);

  return (
    <GlassCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Navigation className="h-4 w-4 text-accent-cyan" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-ink-primary">
            Nearby Report Locations
          </h2>
        </div>
        <StatusBadge
          label={mapsReady ? 'Google Maps Active' : 'Approximate Area View'}
          tone="info"
        />
      </div>

      <p className="text-xs text-ink-muted">{privacyNotice}</p>

      {isBrowserMapsKeyConfigured() && items.length > 0 ? (
        <div
          ref={mapRef}
          aria-label="Lost and found approximate locations map"
          className="h-56 w-full rounded-lg border border-border-subtle bg-subtle"
        />
      ) : (
        <div className="rounded-lg border border-dashed border-border-subtle bg-subtle px-4 py-3 text-xs text-ink-muted">
          {!isBrowserMapsKeyConfigured()
            ? 'Google Maps interactive view is unavailable without VITE_GOOGLE_MAPS_API_KEY. Approximate areas are listed below whenever reports include coordinates.'
            : 'No geo-tagged open reports are available to display on the map yet.'}
        </div>
      )}

      {items.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {items.slice(0, 6).map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-md border border-border-subtle bg-subtle px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-ink-primary">{item.itemName}</p>
                <p className="flex items-center gap-1 truncate text-ink-muted">
                  <MapPin className="h-3 w-3 shrink-0 text-accent-cyan" aria-hidden="true" />
                  <span>{item.approximateLocation}</span>
                </p>
              </div>
              <StatusBadge
                label={item.reportType === 'lost' ? 'Lost' : 'Found'}
                tone={item.reportType === 'lost' ? 'warning' : 'success'}
              />
            </li>
          ))}
        </ul>
      )}
    </GlassCard>
  );
}
