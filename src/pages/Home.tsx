import { useState, useEffect, useCallback, useMemo } from "react";
import { useGeolocation } from "../hooks/useGeolocation";
import { useProximityAlert } from "../hooks/useProximityAlert";
import { useQuests } from "../hooks/useQuests";
import { MapView } from "../components/MapView";
import { Puzzle } from "../components/Puzzle";
import type { InvestigationSite } from "../types/investigationSite";
import { getSiteDirection } from "../utils/distance";

export function Home() {
  const { location, loading: locationLoading, error: locationError } = useGeolocation();
  const { quests, loading: questsLoading, error: questsError, retry } = useQuests();

  const investigationSites: InvestigationSite[] = useMemo(
    () => quests.map((q) => q.investigationSite).filter(Boolean) as InvestigationSite[],
    [quests]
  );

  const { insideCircleIndex, showNotification, dismissNotification } =
    useProximityAlert(location, investigationSites);

  const [showSitePanel, setShowSitePanel] = useState(false);
  const [showPuzzle, setShowPuzzle] = useState(false);
  const [activeQuestIndex, setActiveQuestIndex] = useState(-1);
  // Quest the player chose to travel to via "Let's go there" (-1 = none)
  const [targetIndex, setTargetIndex] = useState(-1);

  // Target reached: clear it so the target card hides (adjusting state during render, per React docs)
  if (targetIndex !== -1 && insideCircleIndex === targetIndex) {
    setTargetIndex(-1);
  }

  const targetSite = investigationSites[targetIndex];
  const targetDirection = targetSite
    ? getSiteDirection(location.latitude, location.longitude, targetSite)
    : null;

  // Show notification first, then puzzle after 3 seconds
  useEffect(() => {
    if (insideCircleIndex !== -1) {
      setActiveQuestIndex(insideCircleIndex);
      setShowSitePanel(false);
      setShowPuzzle(false);

      // Show puzzle after notification hides (3 seconds)
      const timer = setTimeout(() => {
        setShowPuzzle(true);
      }, 3000);

      return () => clearTimeout(timer);
    } else {
      setShowPuzzle(false);
    }
  }, [insideCircleIndex]);

  const handleStartPuzzle = useCallback(() => {
    setShowSitePanel(false);
    setShowPuzzle(true);
  }, []);

  const handleBackToMap = useCallback(() => {
    setShowPuzzle(false);
  }, []);

  const handleCloseSitePanel = useCallback(() => {
    setShowSitePanel(false);
  }, []);

  // Why: the player picked a quest they are not at yet and wants to be guided there.
  // Duty: stores that quest as the current target, which drives the target card and the guide arrow.
  const handleGoToSite = useCallback((index: number) => {
    setTargetIndex(index);
  }, []);

  const handleMarkerClick = useCallback(
    (index: number) => {
      // If detective is inside a zone and clicks that same zone, show puzzle
      if (insideCircleIndex !== -1 && index === insideCircleIndex) {
        setActiveQuestIndex(index);
        setShowPuzzle(true);
      }
    },
    [insideCircleIndex]
  );

  const handleSubmitAnswer = useCallback(
    (answer: string) => {
      const quest = quests[activeQuestIndex];
      if (!quest) return;

      const expected = quest.puzzle.expectedSolution;
      const correct = expected.caseSensitive
        ? answer === expected.answer
        : answer.toLowerCase() === expected.answer.toLowerCase();

      if (correct) {
        alert("✅ Correct! Case solved!");
        setShowPuzzle(false);
      } else {
        alert("❌ Wrong answer. Try again!");
      }
    },
    [activeQuestIndex, quests]
  );

  // Only block on location; quests load in the background and appear on the map when ready
  if (locationLoading) {
    return (
      <div className="status-screen">
        <div className="status-content">
          <div className="spinner" />
          <p>Detecting your location...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="home">
      {questsLoading && (
        <div className="quests-loading" role="status" aria-live="polite">
          <div className="quests-loading__spinner" aria-hidden="true" />
          <span>Loading quests...</span>
        </div>
      )}

      {(locationError || questsError) && (
        <div className="error-banner">
          <p>
            ⚠️ {locationError && `Location: ${locationError}. `}
            {questsError && `Quests: ${questsError}. `}
            {locationError && "Showing default location (Eindhoven)."}
          </p>
          {questsError && (
            <button className="error-banner__retry" onClick={retry}>
              Retry
            </button>
          )}
        </div>
      )}

      {showNotification && insideCircleIndex !== -1 && (
        /* Entering investigation site notification */
        <div className="proximity-notification">
          <div className="proximity-notification__content">
            <span className="proximity-notification__icon">🔍</span>
            <div>
              <strong>You entered a mystery zone!</strong>
              <p>
                {investigationSites[insideCircleIndex].title} — Radius:{" "}
                {investigationSites[insideCircleIndex].radius}m
              </p>
            </div>
            <button
              className="proximity-notification__dismiss"
              onClick={dismissNotification}
              aria-label="Dismiss"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <MapView
        location={location}
        circles={investigationSites}
        quests={quests}
        activeCircleIndex={insideCircleIndex}
        onMarkerClick={handleMarkerClick}
        targetIndex={targetIndex}
        onGoToSite={handleGoToSite}
      />

      {/* Current target — hidden once the detective reaches the site */}
      {targetDirection && (
        <section className="target-card" aria-label="Current target">
          <p className="target-card__name">
            <strong>Target:</strong> {quests[targetIndex]?.title || targetDirection.site.title}
          </p>
          <p className="target-card__distance">{Math.round(targetDirection.distanceToEdge)} m</p>
        </section>
      )}

      {/* Site panel — shows when detective is inside a zone */}
      {activeQuestIndex !== -1 && showSitePanel && (
        <div className="site-panel site-panel--open">
          <button
            className="site-panel__close"
            onClick={handleCloseSitePanel}
            aria-label="Close"
          >
            ✕
          </button>
          <h3 className="site-panel__title">
            📍 {investigationSites[activeQuestIndex]?.title}
          </h3>
          <p className="site-panel__text">
            You are inside the investigation zone. Ready to solve the puzzle?
          </p>
          <button className="site-panel__action" onClick={handleStartPuzzle}>
            🧩 Start Puzzle
          </button>
        </div>
      )}

      {/* Puzzle full-screen view */}
      {activeQuestIndex !== -1 && quests[activeQuestIndex] && (
        <Puzzle
          puzzle={quests[activeQuestIndex].puzzle}
          isOpen={showPuzzle}
          onClose={handleBackToMap}
          onSubmitAnswer={handleSubmitAnswer}
        />
      )}
    </div>
  );
}
