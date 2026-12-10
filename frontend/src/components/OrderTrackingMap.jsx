/**
 * src/components/OrderTrackingMap.jsx
 * ----------------------------------------------------
 * Customer Live Order Tracking Map (Leaflet + OpenStreetMap):
 *  - Shows Kitchen origin pin, Customer drop pin, route polyline,
 *    and moving Delivery Partner marker (live GPS when pushed by rider,
 *    or smooth en-route movement when order_status is out_for_delivery).
 */

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ExternalLink, Navigation, Phone } from 'lucide-react';
import {
  DEFAULT_MAP_CENTER,
  buildGoogleMapsNavUrl,
  parseCoord,
} from '../utils/geoHelpers';
import '../styles/mapWidgets.css';

function makeMarkerIcon(badgeClass, labelHtml) {
  return L.divIcon({
    className: 'hf-pin-marker',
    html: `<div class="hf-pin-badge ${badgeClass}">${labelHtml}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

export default function OrderTrackingMap({
  orderStatus,
  deliveryLocation,
  kitchenLocation,
  riderLocation,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const riderMarkerRef = useRef(null);
  const routeLineRef = useRef(null);

  const dropLat =
    parseCoord(deliveryLocation?.lat) ?? DEFAULT_MAP_CENTER.lat + 0.011;
  const dropLng =
    parseCoord(deliveryLocation?.lng) ?? DEFAULT_MAP_CENTER.lng + 0.013;

  const kitLat =
    parseCoord(kitchenLocation?.lat) ?? dropLat - 0.012;
  const kitLng =
    parseCoord(kitchenLocation?.lng) ?? dropLng - 0.014;

  const liveRiderLat = parseCoord(riderLocation?.lat);
  const liveRiderLng = parseCoord(riderLocation?.lng);
  const hasLiveRiderGps = liveRiderLat !== null && liveRiderLng !== null;

  // Simulated en-route step (0..1) used only while out_for_delivery before live rider GPS arrives
  const [simProgress, setSimProgress] = useState(0.35);

  useEffect(() => {
    if (hasLiveRiderGps || orderStatus !== 'out_for_delivery') return undefined;
    const interval = window.setInterval(() => {
      setSimProgress((p) => (p >= 0.9 ? 0.25 : Number((p + 0.04).toFixed(2))));
    }, 1800);
    return () => window.clearInterval(interval);
  }, [hasLiveRiderGps, orderStatus]);

  const effectiveRiderPos = (() => {
    if (hasLiveRiderGps) {
      return [liveRiderLat, liveRiderLng];
    }
    if (orderStatus === 'delivered') {
      return [dropLat, dropLng];
    }
    if (orderStatus === 'out_for_delivery') {
      return [
        kitLat + (dropLat - kitLat) * simProgress,
        kitLng + (dropLng - kitLng) * simProgress,
      ];
    }
    if (orderStatus === 'ready_for_delivery') {
      return [
        kitLat + (dropLat - kitLat) * 0.08,
        kitLng + (dropLng - kitLng) * 0.08,
      ];
    }
    return [kitLat, kitLng];
  })();

  // Initialize Leaflet map once per tracking card open
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const map = L.map(containerRef.current, {
      center: [(kitLat + dropLat) / 2, (kitLng + dropLng) / 2],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    L.marker([kitLat, kitLng], {
      icon: makeMarkerIcon('hf-pin-kitchen', '🍳'),
    })
      .bindPopup('Rama Kutumba Ruchulu Kitchen')
      .addTo(map);

    L.marker([dropLat, dropLng], {
      icon: makeMarkerIcon('hf-pin-drop', '🏠'),
    })
      .bindPopup(deliveryLocation?.landmark || 'Your Delivery Drop')
      .addTo(map);

    const line = L.polyline(
      [
        [kitLat, kitLng],
        [dropLat, dropLng],
      ],
      {
        color: '#c85a32',
        weight: 3,
        dashArray: '6, 8',
        opacity: 0.75,
      }
    ).addTo(map);

    const riderMarker = L.marker([kitLat, kitLng], {
      icon: makeMarkerIcon('hf-pin-rider', '🛵'),
    })
      .bindPopup(riderLocation?.driverName || 'Delivery Partner')
      .addTo(map);

    mapRef.current = map;
    riderMarkerRef.current = riderMarker;
    routeLineRef.current = line;

    const bounds = L.latLngBounds([
      [kitLat, kitLng],
      [dropLat, dropLng],
    ]);
    map.fitBounds(bounds.pad(0.28));

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 180);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      riderMarkerRef.current = null;
      routeLineRef.current = null;
    };
  }, [dropLat, dropLng, kitLat, kitLng, deliveryLocation?.landmark, riderLocation?.driverName]);

  const [riderLat, riderLng] = effectiveRiderPos;

  // Smoothly move delivery partner pin + update polyline when position changes
  useEffect(() => {
    const pos = [riderLat, riderLng];
    if (riderMarkerRef.current) {
      riderMarkerRef.current.setLatLng(pos);
    }
    if (routeLineRef.current) {
      routeLineRef.current.setLatLngs([
        [kitLat, kitLng],
        pos,
        [dropLat, dropLng],
      ]);
    }
  }, [riderLat, riderLng, kitLat, kitLng, dropLat, dropLng]);

  const statusText =
    orderStatus === 'delivered'
      ? 'Delivered to your doorstep'
      : hasLiveRiderGps
        ? 'Live Rider GPS Active'
        : orderStatus === 'out_for_delivery'
          ? 'Delivery partner on the way'
          : orderStatus === 'ready_for_delivery'
            ? 'Packed & awaiting rider pickup'
            : 'Kitchen preparing your meal';

  return (
    <div className="track-map-wrap">
      <div className="track-map-header">
        <span className="font-bold text-espresso-900 inline-flex items-center gap-1.5">
          <Navigation className="w-3.5 h-3.5 text-terracotta-500" />
          Live Delivery Map
        </span>
        <span className="track-map-live-pill">
          <span className="w-2 h-2 rounded-full bg-sage-600 animate-pulse" />
          {statusText}
        </span>
      </div>

      <div ref={containerRef} className="track-map-canvas" />

      <div className="track-map-footer">
        <div className="flex flex-wrap items-center gap-2">
          <span>
            🍳 Kitchen → 🛵{' '}
            <strong>{riderLocation?.driverName || 'Delivery Partner'}</strong> → 🏠 Drop
          </span>
          {riderLocation?.driverPhone && (
            <a
              href={`tel:${riderLocation.driverPhone}`}
              className="track-map-nav-link"
            >
              <Phone className="w-3 h-3" />
              Call
            </a>
          )}
        </div>

        {parseCoord(deliveryLocation?.lat) !== null && (
          <a
            href={buildGoogleMapsNavUrl(dropLat, dropLng)}
            target="_blank"
            rel="noreferrer"
            className="track-map-nav-link"
          >
            Open Drop Pin
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    </div>
  );
}
