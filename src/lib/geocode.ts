export interface GeoPlace {
  name: string;
  lat: number;
  lon: number;
  state: string;
}

/** Normalise a Nominatim jsonv2 result (addressdetails=1). Returns null outside Malaysia. */
export function parseNominatim(r: Record<string, unknown>): GeoPlace | null {
  const lat = Number(r.lat);
  const lon = Number(r.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 0.5 || lat > 8 || lon < 99 || lon > 120) return null;
  const a = (r.address ?? {}) as Record<string, string | undefined>;
  const own = String(r.name || "").trim();
  const area = a.village || a.suburb || a.town || a.city || a.municipality || a.county || a.state_district || "";
  const name = own && area && own !== area ? `${own}, ${area}` : own || area || String(r.display_name ?? "").split(",")[0];
  if (!name) return null;
  return { name, lat, lon, state: a.state ?? "" };
}
