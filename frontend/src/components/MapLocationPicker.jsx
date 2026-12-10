/**
 * src/components/MapLocationPicker.jsx
 * ----------------------------------------------------
 * Swiggy/Zomato-style Center-Pin OpenStreetMap Picker:
 *  - Drag/pan the map freely underneath the centered pin (or click anywhere)
 *  - Floating "Use Current Location" GPS button on the map corner
 *  - Search street / PG / area above the map
 *  - Auto-fills Pincode & Street Address when the map settles
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Loader2, MapPin, Search } from 'lucide-react';
import {
  DEFAULT_MAP_CENTER,
  parseCoord,
  reverseGeocodeCoords,
  searchAddressPlaces,
} from '../utils/geoHelpers';
import '../styles/mapWidgets.css';

export default function MapLocationPicker({
  latitude,
  longitude,
  onLocationPicked,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const onPickedRef = useRef(onLocationPicked);
  const suppressNextMoveRef = useRef(true);
  const debounceTimerRef = useRef(null);

  useEffect(() => {
    onPickedRef.current = onLocationPicked;
  }, [onLocationPicked]);

  const initialLat = parseCoord(latitude) ?? DEFAULT_MAP_CENTER.lat;
  const initialLng = parseCoord(longitude) ?? DEFAULT_MAP_CENTER.lng;

  const [isLocating, setIsLocating] = useState(false);
  const [isDraggingMap, setIsDraggingMap] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [statusMsg, setStatusMsg] = useState('');

  const resolveCoords = useCallback(async (lat, lng) => {
    const fixedLat = Number(lat.toFixed(6));
    const fixedLng = Number(lng.toFixed(6));

    setStatusMsg('Detecting street & pincode...');
    const geo = await reverseGeocodeCoords(fixedLat, fixedLng);

    onPickedRef.current?.({
      latitude: fixedLat,
      longitude: fixedLng,
      pincode: geo?.pincode || '',
      addressLine: geo?.addressLine || '',
      landmark: geo?.landmark || '',
    });

    if (geo?.pincode) {
      setStatusMsg(`Detected PIN ${geo.pincode}`);
    } else if (geo?.addressLine) {
      setStatusMsg('Pinned! Check or complete 6-digit pincode below.');
    } else {
      setStatusMsg('Location pinned — enter address & pincode below.');
    }
  }, []);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const map = L.map(containerRef.current, {
      center: [initialLat, initialLng],
      zoom: parseCoord(latitude) !== null ? 16 : 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    map.on('movestart', () => {
      if (!suppressNextMoveRef.current) {
        setIsDraggingMap(true);
      }
    });

    map.on('moveend', () => {
      setIsDraggingMap(false);
      if (suppressNextMoveRef.current) {
        suppressNextMoveRef.current = false;
        return;
      }
      const center = map.getCenter();
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        resolveCoords(center.lat, center.lng);
      }, 320);
    });

    map.on('click', (e) => {
      map.panTo(e.latlng, { animate: true });
    });

    mapRef.current = map;

    const sizeTimer = window.setTimeout(() => {
      suppressNextMoveRef.current = true;
      map.invalidateSize();
      window.setTimeout(() => {
        suppressNextMoveRef.current = false;
      }, 60);
    }, 180);

    return () => {
      window.clearTimeout(sizeTimer);
      if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
      map.remove();
      mapRef.current = null;
    };
  }, [initialLat, initialLng, latitude, resolveCoords]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setStatusMsg('Browser GPS unavailable — drag map or search area above.');
      return;
    }

    setIsLocating(true);
    setStatusMsg('Getting your GPS location...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setIsLocating(false);
        const { latitude: lat, longitude: lng } = pos.coords;
        if (mapRef.current) {
          suppressNextMoveRef.current = true;
          mapRef.current.setView([lat, lng], 17, { animate: true });
        }
        await resolveCoords(lat, lng);
      },
      (err) => {
        setIsLocating(false);
        setStatusMsg(
          err.code === 1
            ? 'GPS permission denied — search area or drag the map instead.'
            : 'Unable to fetch GPS — search area or drag the map.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleSearchPlace = async () => {
    if (!searchText.trim()) return;
    setIsSearching(true);
    setStatusMsg('');
    const results = await searchAddressPlaces(searchText);
    setIsSearching(false);
    setSearchResults(results);
    if (results.length === 0) {
      setStatusMsg('No area matched. Try adding your city name or drag the map.');
    }
  };

  const handlePickSearchResult = (item) => {
    setSearchResults([]);
    if (mapRef.current) {
      suppressNextMoveRef.current = true;
      mapRef.current.setView([item.lat, item.lng], 16, { animate: true });
    }
    onPickedRef.current?.({
      latitude: Number(item.lat.toFixed(6)),
      longitude: Number(item.lng.toFixed(6)),
      pincode: item.pincode || '',
      addressLine: item.addressLine || '',
      landmark: item.landmark || '',
    });
    setStatusMsg(item.pincode ? `Pinned PIN ${item.pincode}` : 'Area pinned on map');
  };

  const hasCoords = parseCoord(latitude) !== null && parseCoord(longitude) !== null;

  return (
    <div className="map-picker-wrap">
      {/* Search Bar */}
      <div className="map-search-bar">
        <div className="map-search-row">
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearchPlace();
              }
            }}
            placeholder="Search street, PG, landmark or area..."
            className="map-search-input"
          />
          <button
            type="button"
            disabled={isSearching}
            onClick={handleSearchPlace}
            className="map-search-btn"
          >
            <Search className="w-3 h-3" />
            {isSearching ? '...' : 'Search'}
          </button>
        </div>

        {searchResults.length > 0 && (
          <div className="map-search-results">
            {searchResults.map((item, idx) => (
              <button
                key={`${item.lat}-${item.lng}-${idx}`}
                type="button"
                onClick={() => handlePickSearchResult(item)}
                className="map-search-option"
              >
                <span className="font-semibold block truncate">{item.displayName}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Map Canvas with Center Pin & Floating GPS Button */}
      <div className="map-stage">
        <div ref={containerRef} className="map-canvas-box" />

        <div className="map-center-pin-overlay" data-moving={isDraggingMap}>
          <span className="map-center-pin-head" data-pinned={hasCoords}>
            {isDraggingMap
              ? 'Move map to place pin'
              : hasCoords
                ? 'Delivering Here'
                : 'Drag map to adjust'}
          </span>
          <div className="map-center-pin-dot">
            <MapPin className="w-4 h-4" />
          </div>
          <div className="map-center-pin-tip" />
          <div className="map-center-pin-shadow" />
        </div>

        <button
          type="button"
          disabled={isLocating}
          onClick={handleUseCurrentLocation}
          className="map-gps-float-btn"
        >
          {isLocating ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Locating...
            </>
          ) : (
            <>
              <Crosshair className="w-3.5 h-3.5" />
              Use Current Location
            </>
          )}
        </button>
      </div>

      <div className="map-coord-bar">
        <span>
          {statusMsg || 'Drag the map or tap Use Current Location to auto-fill address & PIN.'}
        </span>
        {hasCoords && (
          <span className="map-coord-pill">
            Pinned ({Number(latitude).toFixed(4)}, {Number(longitude).toFixed(4)})
          </span>
        )}
      </div>
    </div>
  );
}
