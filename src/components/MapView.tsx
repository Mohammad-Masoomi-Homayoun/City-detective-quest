import { useState, useCallback, useMemo, useRef } from "react";
import MapGL, { type Viewport } from "@urbica/react-map-gl";
import { LngLat, type Map as MaplibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Detective } from "./Detective";
import { InvestigationSite as InvestigationSiteLayer } from "./InvestigationSite";
import type { GeoLocation } from "../hooks/useGeolocation";
import type { InvestigationSite } from "../types/investigationSite";
import type { Quest } from "../types/quest";
import { findClosestOpenSite } from "../utils/distance";
import { getOverviewBounds } from "../utils/geoCircle";

interface MapViewProps {
  location: GeoLocation;
  circles?: InvestigationSite[];
  quests?: Quest[];
  activeCircleIndex?: number;
  onMarkerClick?: (index: number) => void;
}

// OpenStreetMap streets style (no token required)
const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";

// Don't zoom in closer than this in overview (e.g. when everything is very close together)
const OVERVIEW_MAX_ZOOM = 18;

/**
 * Why: the overview must keep sites clear of the screen edges and the floating buttons on any screen size.
 * Duty: returns map padding in pixels scaled to the container size, with extra room at the top
 * (overview button) and bottom (locator button).
 */
function getOverviewPadding(width: number, height: number) {
  const base = Math.round(Math.min(Math.max(Math.min(width, height) * 0.08, 24), 80));
  return { top: base + 48, bottom: base + 56, left: base, right: base };
}

export function MapView({ location, circles = [], quests = [], activeCircleIndex = -1, onMarkerClick }: MapViewProps) {
  // Always center on the detective (user) location on first load
  const [viewport, setViewport] = useState<Viewport>({
    latitude: location.latitude,
    longitude: location.longitude,
    zoom: 17,
  });

  const handleViewportChange = useCallback((newViewport: Viewport) => {
    setViewport(newViewport);
  }, []);

  // Why: after panning/zooming away, the player needs a quick way back to themselves (like the locator on map apps).
  // Duty: recenters the controlled viewport on the detective's current location and restores the default zoom.
  const handleRecenter = useCallback(() => {
    setViewport((prev) => ({
      ...prev,
      latitude: location.latitude,
      longitude: location.longitude,
      zoom: Math.max(prev.zoom, 17),
    }));
  }, [location.latitude, location.longitude]);

  const mapRef = useRef<MapGL>(null);

  // Why: the player wants to see where they are relative to all investigation sites at a glance.
  // Duty: fits the detective plus every site circle into the visible map, choosing the zoom from the
  // current screen size, while keeping the map's current rotation.
  const handleOverview = useCallback(() => {
    const map = mapRef.current?.getMap() as MaplibreMap | undefined;
    if (!map || circles.length === 0) return;

    const { clientWidth, clientHeight } = map.getContainer();
    const camera = map.cameraForBounds(
      getOverviewBounds({ lat: location.latitude, lng: location.longitude }, circles),
      {
        padding: getOverviewPadding(clientWidth, clientHeight),
        maxZoom: OVERVIEW_MAX_ZOOM,
        bearing: map.getBearing(),
      }
    );
    const zoom = camera?.zoom;
    if (!camera?.center || zoom == null) return;

    const { lat, lng } = LngLat.convert(camera.center);
    setViewport((prev) => ({ ...prev, latitude: lat, longitude: lng, zoom }));
  }, [circles, location.latitude, location.longitude]);

  // Nearest OPEN site the detective is not yet inside; drives the guide arrow
  const closestSite = useMemo(
    () => findClosestOpenSite(location.latitude, location.longitude, circles),
    [location.latitude, location.longitude, circles]
  );

  // Compensate for map rotation so the arrow keeps pointing at the site on screen
  const arrowRotation = closestSite ? closestSite.bearing - (viewport.bearing ?? 0) : null;
  const arrowLabel = closestSite
    ? `Closest site: ${closestSite.site.title}, ${Math.round(closestSite.distanceToEdge)} m away`
    : undefined;

  return (
    <div className="map-container">
      <MapGL
        ref={mapRef}
        style={{ width: "100%", height: "100%" }}
        mapStyle={MAP_STYLE}
        latitude={viewport.latitude}
        longitude={viewport.longitude}
        zoom={viewport.zoom}
        onViewportChange={handleViewportChange}
      >
        <Detective
          latitude={location.latitude}
          longitude={location.longitude}
          arrowRotation={arrowRotation}
          arrowLabel={arrowLabel}
        />
        {circles.length > 0 && <InvestigationSiteLayer circles={circles} quests={quests} userLocation={location} activeCircleIndex={activeCircleIndex} onMarkerClick={onMarkerClick} />}
      </MapGL>
      <button
        type="button"
        className="overview-button"
        onClick={handleOverview}
        disabled={circles.length === 0}
        aria-label="Overview: show me and all investigation sites"
        title="Overview"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path
            d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>Overview</span>
      </button>
      <button
        type="button"
        className="locate-button"
        onClick={handleRecenter}
        aria-label="Center map on my location"
        title="Center map on my location"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="4" fill="currentColor" />
          <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M12 1v3.5M12 19.5V23M1 12h3.5M19.5 12H23" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
