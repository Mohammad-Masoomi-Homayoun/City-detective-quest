import { Marker } from "@urbica/react-map-gl";
import detectiveLogo from "../assets/detective-logo.png";

interface DetectiveProps {
  latitude: number;
  longitude: number;
  /** Screen rotation in degrees (0 = up) of the guide arrow; null/undefined hides it */
  arrowRotation?: number | null;
  /** Accessible description of where the arrow points */
  arrowLabel?: string;
}

// Detective image is 26px tall and anchored at its bottom, so lift the arrow's orbit to the image center
const ARROW_ORBIT_OFFSET: [number, number] = [0, -13];

/* Detective component */
export function Detective({ latitude, longitude, arrowRotation, arrowLabel }: DetectiveProps) {
  return (
    <>
      {arrowRotation != null && (
        <Marker latitude={latitude} longitude={longitude} anchor="center" offset={ARROW_ORBIT_OFFSET}>
          <div
            className="guide-arrow"
            style={{ transform: `rotate(${arrowRotation}deg)` }}
            role="img"
            aria-label={arrowLabel}
            title={arrowLabel}
          >
            <svg className="guide-arrow__icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d="M8 1 L15 14 L8 10.5 L1 14 Z" fill="currentColor" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
          </div>
        </Marker>
      )}
      <Marker latitude={latitude} longitude={longitude} anchor="bottom">
        <div className="detective-marker" aria-label="Your location">
          <img src={detectiveLogo} alt="Detective" width="26" height="26" />
        </div>
      </Marker>
    </>
  );
}
