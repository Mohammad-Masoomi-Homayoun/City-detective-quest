import { useState, useCallback, useMemo } from "react";
import MapGL, { type Viewport } from "@urbica/react-map-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Detective } from "./Detective";
import { InvestigationSite as InvestigationSiteLayer } from "./InvestigationSite";
import type { GeoLocation } from "../hooks/useGeolocation";
import type { InvestigationSite } from "../types/investigationSite";
import type { Quest } from "../types/quest";
import { findClosestOpenSite } from "../utils/distance";

interface MapViewProps {
  location: GeoLocation;
  circles?: InvestigationSite[];
  quests?: Quest[];
  activeCircleIndex?: number;
  onMarkerClick?: (index: number) => void;
}

// OpenStreetMap streets style (no token required)
const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";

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
