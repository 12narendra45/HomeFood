/**
 * src/utils/geoHelpers.js
 * ----------------------------------------------------
 * Free OpenStreetMap Nominatim geocoding helpers & Google Maps navigation URLs.
 */

export const DEFAULT_MAP_CENTER = {
  lat: 16.5062,
  lng: 80.648,
};

export function parseCoord(val) {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

export function buildGoogleMapsNavUrl(lat, lng) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${lat},${lng}`
  )}`;
}

function formatNominatimResult(data) {
  const addr = data?.address || {};
  const rawPin = String(addr.postcode || '').replace(/\D/g, '').slice(0, 6);

  const lineParts = [
    addr.house_number,
    addr.building,
    addr.road || addr.pedestrian || addr.residential,
    addr.neighbourhood || addr.suburb || addr.quarter,
    addr.city_district || addr.city || addr.town || addr.village,
  ].filter(Boolean);

  const uniqueParts = [...new Set(lineParts)];
  const addressLine =
    uniqueParts.join(', ') ||
    (data?.display_name ? data.display_name.split(',').slice(0, 3).join(',').trim() : '');

  const landmark =
    addr.amenity ||
    addr.building ||
    addr.neighbourhood ||
    addr.suburb ||
    '';

  return {
    pincode: rawPin,
    addressLine,
    landmark,
    displayName: data?.display_name || addressLine,
  };
}

/**
 * Reverse-geocodes GPS coordinates into Indian street address & 6-digit pincode.
 */
export async function reverseGeocodeCoords(lat, lng) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&addressdetails=1`;

    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return formatNominatimResult(data);
  } catch {
    return null;
  }
}

/**
 * Searches Indian addresses / colonies / landmarks via OpenStreetMap Nominatim.
 */
export async function searchAddressPlaces(query) {
  const q = (query || '').trim();
  if (!q) return [];

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&limit=4&addressdetails=1&q=${encodeURIComponent(
      q
    )}`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    });
    if (!res.ok) return [];
    const list = await res.json();
    if (!Array.isArray(list)) return [];

    return list.map((item) => {
      const formatted = formatNominatimResult(item);
      return {
        lat: Number(item.lat),
        lng: Number(item.lon),
        ...formatted,
      };
    });
  } catch {
    return [];
  }
}
