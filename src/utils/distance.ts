import type { InvestigationSite } from "../types/investigationSite";

const EARTH_RADIUS = 6371000; // meters

/**
 * Calculate the distance in meters between two geographic points
 * using the Haversine formula.
 */
export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS * c;
}

/**
 * Check if a point (lat, lng) is inside any of the given circles.
 * Returns the index of the first matching circle, or -1 if none.
 */
export function findCircleContainingPoint(
  lat: number,
  lng: number,
  circles: InvestigationSite[]
): number {
  if (!circles || circles.length === 0) return -1;

  for (let i = 0; i < circles.length; i++) {
    const circle = circles[i];
    if (!circle || circle.lat == null || circle.lng == null) continue;

    const distance = haversineDistance(lat, lng, circle.lat, circle.lng);
    if (distance <= circle.radius) {
      return i;
    }
  }
  return -1;
}

/**
 * Why: the guide arrow next to the detective needs to know which way to point.
 * Duty: returns the initial compass bearing (0 = north, 90 = east, clockwise, 0–360)
 * from point 1 to point 2.
 */
export function bearingBetween(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const φ1 = toRad(lat1);
  const φ2 = toRad(lat2);
  const Δλ = toRad(lng2 - lng1);

  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);

  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export interface ClosestSite {
  site: InvestigationSite;
  /** Distance in meters from the point to the edge of the site's circle */
  distanceToEdge: number;
  /** Compass bearing from the point to the site's center */
  bearing: number;
}

/**
 * Why: the detective should be guided toward the nearest site they still have to investigate.
 * Duty: finds the OPEN site whose circle edge is closest to the point. Returns null when there
 * are no OPEN sites or the point is already inside the closest one (no guidance needed).
 */
export function findClosestOpenSite(
  lat: number,
  lng: number,
  sites: InvestigationSite[]
): ClosestSite | null {
  let closest: ClosestSite | null = null;

  for (const site of sites) {
    if (!site || site.status !== "OPEN" || site.lat == null || site.lng == null) continue;

    const distanceToEdge = haversineDistance(lat, lng, site.lat, site.lng) - site.radius;
    if (!closest || distanceToEdge < closest.distanceToEdge) {
      closest = { site, distanceToEdge, bearing: 0 };
    }
  }

  if (!closest || closest.distanceToEdge <= 0) return null;

  closest.bearing = bearingBetween(lat, lng, closest.site.lat, closest.site.lng);
  return closest;
}

/**
 * Why: once the player picks a target quest ("Let's go there"), the arrow and the target card
 * must guide them to that specific site instead of the closest one.
 * Duty: returns the distance to the edge of the site's circle and the bearing to its center,
 * or null when the point is already inside the site.
 */
export function getSiteDirection(
  lat: number,
  lng: number,
  site: InvestigationSite
): ClosestSite | null {
  const distanceToEdge = haversineDistance(lat, lng, site.lat, site.lng) - site.radius;
  if (distanceToEdge <= 0) return null;

  return { site, distanceToEdge, bearing: bearingBetween(lat, lng, site.lat, site.lng) };
}
