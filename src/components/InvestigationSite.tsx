import { useMemo, useState, useCallback, useEffect } from "react";
import { Source, Layer, Marker } from "@urbica/react-map-gl";
import type { InvestigationSite } from "../types/investigationSite";
import type { Quest } from "../types/quest";
import type { GeoLocation } from "../hooks/useGeolocation";
import { circlesToGeoJSON } from "../utils/geoCircle";
import { haversineDistance } from "../utils/distance";
import failedImg from "../assets/failed.avif";
import solvedImg from "../assets/solved.png";

interface InvestigationSiteProps {
  circles: InvestigationSite[];
  quests?: Quest[];
  userLocation: GeoLocation;
  activeCircleIndex?: number;
  onMarkerClick?: (index: number) => void;
  /** Called when the player picks this site as their target ("Let's go there") */
  onGoToSite?: (index: number) => void;
  fillColor?: string;
  fillOpacity?: number;
  strokeColor?: string;
  strokeWidth?: number;
}

interface PanelInfo {
  index: number;
  circle: InvestigationSite;
}

/* InvestigationSite component*/
export function InvestigationSite({
  circles,
  quests = [],
  userLocation,
  activeCircleIndex = -1,
  onMarkerClick,
  onGoToSite,
  fillColor = "rgba(26, 115, 232, 0.25)",
  fillOpacity = 1,
  strokeColor = "rgba(26, 115, 232, 0.8)",
  strokeWidth = 2,
}: InvestigationSiteProps) {
  const openCircles = useMemo(
    () => circles.filter((c) => c && c.status === "OPEN"),
    [circles]
  );
  const geojson = useMemo(() => circlesToGeoJSON(openCircles), [openCircles]);
  const [panelInfo, setPanelInfo] = useState<PanelInfo | null>(null);

  // Auto-open panel and vibrate when detective enters a zone
  useEffect(() => {
    if (activeCircleIndex !== -1) {
      setPanelInfo({ index: activeCircleIndex, circle: circles[activeCircleIndex] });

      if (navigator.vibrate) {
        navigator.vibrate(200);
      }
    }
  }, [activeCircleIndex, circles]);

  const handleMarkerClick = useCallback(
    (index: number) => {
      // Notify parent about the click
      if (onMarkerClick) {
        onMarkerClick(index);
      }

      // Only show info panel if detective is NOT inside a zone,
      // or if clicking a different site than the one detective is in
      if (activeCircleIndex === -1 || index !== activeCircleIndex) {
        setPanelInfo({ index, circle: circles[index] });
      }

      // Vibrate on mobile
      if (navigator.vibrate) {
        navigator.vibrate(100);
      }

      // Browser notification on desktop
      if (!navigator.vibrate && "Notification" in window) {
        if (Notification.permission === "granted") {
          new Notification("🔍 Investigation Site", {
            body: `Zone #${index + 1} — ${circles[index].status}`,
          });
        } else if (Notification.permission !== "denied") {
          Notification.requestPermission().then((permission) => {
            if (permission === "granted") {
              new Notification("🔍 Investigation Site", {
                body: `Zone #${index + 1} — ${circles[index].status}`,
              });
            }
          });
        }
      }
    },
    [circles, onMarkerClick, activeCircleIndex]
  );

  const handleClosePanel = useCallback(() => {
    setPanelInfo(null);
  }, []);

  // Why: the player is away from this site and wants to travel there to solve its puzzle.
  // Duty: tells the parent this site is the new target and closes the panel so the map is visible.
  const handleGoToSite = useCallback(() => {
    if (!panelInfo) return;
    onGoToSite?.(panelInfo.index);
    setPanelInfo(null);
  }, [panelInfo, onGoToSite]);

  return (
    <>
      <Source id="investigation-site-source" type="geojson" data={geojson}>
        <Layer
          id="investigation-site-fill"
          type="fill"
          source="investigation-site-source"
          paint={{
            "fill-color": fillColor,
            "fill-opacity": fillOpacity,
          }}
        />
        <Layer
          id="investigation-site-stroke"
          type="line"
          source="investigation-site-source"
          paint={{
            "line-color": strokeColor,
            "line-width": strokeWidth,
          }}
        />
      </Source>

      {/* Marker at the center of each circle based on status */}
      {circles.map((circle, index) => (
        <Marker
          key={index}
          latitude={circle.lat}
          longitude={circle.lng}
          anchor="center"
        >
          {circle.status === "FAILED" ? (
            <div
              className="site-marker"
              aria-label="Failed investigation"
              onClick={() => handleMarkerClick(index)}
            >
              <img src={failedImg} alt="Failed" width="38" height="38" />
            </div>
          ) : circle.status === "SOLVED" ? (
            <div
              className="site-marker"
              aria-label="Solved investigation"
              onClick={() => handleMarkerClick(index)}
            >
              <img src={solvedImg} alt="Solved" width="38" height="38" />
            </div>
          ) : (
            <div
              className="jumping-question-mark"
              aria-label="Open investigation"
              onClick={() => handleMarkerClick(index)}
            >
              <span>?</span>
            </div>
          )}
        </Marker>
      ))}

      {/* Investivation Site Info panel — shown when clicking a site the detective is NOT inside */}
      {(activeCircleIndex === -1 || (panelInfo && panelInfo.index !== activeCircleIndex)) && (
        <div className={`info-panel ${panelInfo ? "info-panel--visible" : ""} ${panelInfo ? `info-panel--${panelInfo.circle.status.toLowerCase()}` : ""}`}>
          {panelInfo && (
            <>
              <button
                className="info-panel__close"
                onClick={handleClosePanel}
                aria-label="Close panel"
              >
                ✕
              </button>
              <h3 className="info-panel__title">🔍 {quests[panelInfo.index]?.title || panelInfo.circle.title}</h3>
              <p className="info-panel__text">
                {quests[panelInfo.index]?.description}
              </p>
              <p className="info-panel__text">
                <strong>Distance:</strong>{" "}
                {Math.round(
                  haversineDistance(
                    userLocation.latitude,
                    userLocation.longitude,
                    panelInfo.circle.lat,
                    panelInfo.circle.lng
                  )
                )}m away from you
              </p>
              <p className="info-panel__text">
                Radius: <strong>{panelInfo.circle.radius}m</strong>
              </p>
              {/* Only open sites the detective is not inside can be targeted */}
              {onGoToSite && panelInfo.circle.status === "OPEN" && panelInfo.index !== activeCircleIndex && (
                <button type="button" className="info-panel__action" onClick={handleGoToSite}>
                  🧭 Let's go there
                </button>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
