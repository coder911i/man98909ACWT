import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import gsap from "gsap";
import { useThreeScene } from "../../three/useThreeScene";
import { GRAHA_NAMES } from "../../three/solarSystemHeroScene";
import "./SolarSystemHero.css";

const loadScene = () => import("../../three/solarSystemHeroScene");

const GRAHA_INFO = {
  Surya: {
    title: "Surya — The Sun",
    graha: "Soul, Authority, Vitality",
    element: "Fire",
    gem: "Ruby (Manik)",
    description:
      "The sovereign of the nine planets, Surya represents the soul (Atman), father, government, and self-confidence. A strong Sun bestows leadership, clarity, and radiant health.",
    color: "#ffd9a0",
  },
  Chandra: {
    title: "Chandra — The Moon",
    graha: "Mind, Emotions, Mother",
    element: "Water",
    gem: "Pearl (Moti)",
    description:
      "Chandra governs the mind, emotions, intuition, and the mother. A well-placed Moon gives mental peace, emotional balance, and nurturing energy.",
    color: "#ffffff",
  },
  Mangal: {
    title: "Mangal — Mars",
    graha: "Courage, Action, Siblings",
    element: "Fire",
    gem: "Coral (Moonga)",
    description:
      "The warrior planet, Mangal rules energy, courage, ambition, and land. It grants drive and protection but can cause aggression when afflicted.",
    color: "#ff6b35",
  },
  Budh: {
    title: "Budh — Mercury",
    graha: "Intellect, Speech, Commerce",
    element: "Earth",
    gem: "Emerald (Panna)",
    description:
      "Budh governs intelligence, communication, trade, and analytical ability. A strong Mercury brings wit, eloquence, and business success.",
    color: "#a8c0c0",
  },
  Guru: {
    title: "Guru — Jupiter",
    graha: "Wisdom, Wealth, Spirituality",
    element: "Ether",
    gem: "Yellow Sapphire (Pukhraj)",
    description:
      "The preceptor of the gods, Guru rules wisdom, dharma, higher knowledge, and prosperity. It is the most benefic of all planets.",
    color: "#ffd27f",
  },
  Shukra: {
    title: "Shukra — Venus",
    graha: "Love, Beauty, Luxury",
    element: "Water",
    gem: "Diamond (Heera)",
    description:
      "Shukra governs love, marriage, beauty, art, and material comforts. It bestows charm, creativity, and worldly enjoyment.",
    color: "#f8e7a1",
  },
  Shani: {
    title: "Shani — Saturn",
    graha: "Discipline, Karma, Longevity",
    element: "Air",
    gem: "Blue Sapphire (Neelam)",
    description:
      "The taskmaster of the zodiac, Shani teaches through delay, discipline, and hardship. A strong Saturn gives endurance, integrity, and lasting achievement.",
    color: "#4a4e69",
  },
  Rahu: {
    title: "Rahu — North Node",
    graha: "Obsession, Innovation, Foreign",
    element: "Air",
    gem: "Hessonite (Gomed)",
    description:
      "The shadow planet Rahu represents desire, ambition, unconventional thinking, and foreign connections. It can bring sudden rise or illusion.",
    color: "#2d3436",
  },
  Ketu: {
    title: "Ketu — South Node",
    graha: "Detachment, Spirituality, Moksha",
    element: "Fire",
    gem: "Cat's Eye (Lehsunia)",
    description:
      "Ketu is the planet of liberation, past-life karma, mysticism, and detachment. It dissolves ego and leads the soul toward moksha.",
    color: "#6c5b7b",
  },
};

const SolarSystemHero = () => {
  const { containerRef, canvasRef, poster, ready, sceneApi } = useThreeScene(
    loadScene,
    {
      onGrahaHover: (key) => setHoveredGraha(key || null),
      onGrahaClick: (key) => {
        const info = GRAHA_NAMES.includes(key || "")
          ? { key, name: key, graha: key, element: "", gem: "", shadow: false }
          : null;
        if (info) {
          sceneRef.current?.selectGraha(key);
          setSelectedGraha(info);
        }
      },
    }
  );
  const contentRef = useRef(null);
  const panelRef = useRef(null);
  const sceneRef = useRef(null);
  const [animated, setAnimated] = useState(false);
  const [selectedGraha, setSelectedGraha] = useState(null);
  const [hoveredGraha, setHoveredGraha] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const location = useLocation();

  // Capture the scene API once it is ready.
  useEffect(() => {
    if (sceneApi) {
      sceneRef.current = sceneApi;
    }
  }, [sceneApi]);

  // GSAP entrance animation.
  useEffect(() => {
    if (!ready || animated) return;

    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dur = reduce ? 0 : 1;

    const tl = gsap.timeline();

    tl.from(containerRef.current, {
      opacity: 0,
      duration: dur,
      ease: "power2.out",
    })
      .from(
        contentRef.current,
        {
          opacity: 0,
          y: 50,
          duration: dur,
          ease: "power3.out",
        },
        "-=0.4"
      )
      .from(
        contentRef.current.querySelectorAll(".hero-line"),
        {
          opacity: 0,
          y: 25,
          duration: 0.5,
          stagger: 0.14,
          ease: "power2.out",
        },
        "-=0.35"
      )
      .from(
        contentRef.current.querySelectorAll(".hero-cta"),
        {
          opacity: 0,
          y: 25,
          duration: 0.5,
          stagger: 0.16,
          ease: "back.out(1.4)",
        },
        "-=0.25"
      )
      .from(
        ".hero-scroll-cue",
        {
          opacity: 0,
          y: 20,
          duration: 0.6,
          ease: "power2.out",
        },
        "-=0.2"
      );

    setAnimated(true);
  }, [ready, animated]);

  // Fullscreen toggle.
  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (!isFullscreen) {
      if (el.requestFullscreen) el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      setIsFullscreen(false);
    }
  };

  const handleDocumentFullscreenChange = () => {
    const fs =
      !!document.fullscreenElement || !!document.webkitFullscreenElement;
    setIsFullscreen(fs);
  };

  useEffect(() => {
    document.addEventListener("fullscreenchange", handleDocumentFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleDocumentFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleDocumentFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleDocumentFullscreenChange);
    };
  }, []);

  // Scroll-driven camera zoom.
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const scrollProgress = window.scrollY / (window.innerHeight * 0.8);
          if (sceneRef.current && sceneRef.current.setCameraDistance) {
            sceneRef.current.setCameraDistance(17 + scrollProgress * 14);
          }
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [sceneRef.current]);

  // Close panel when navigating away.
  useEffect(() => {
    return () => {
      setSelectedGraha(null);
    };
  }, [location.pathname]);

  const closePanel = () => {
    setSelectedGraha(null);
  };

  const graha = selectedGraha ? GRAHA_INFO[selectedGraha.key] : null;

  return (
    <section
      className={`solar-hero${poster ? " solar-hero--poster" : ""} ${animated ? " hero-animated" : ""} ${isFullscreen ? " solar-hero--fullscreen" : ""}`}
      ref={contentRef}
      aria-label="Hero"
    >
      <div
        className="solar-hero-stage"
        ref={containerRef}
        aria-hidden="true"
      >
        {ready && <canvas className="solar-hero-canvas" ref={canvasRef} />}
      </div>

      {/* Fullscreen control over the canvas. */}
      <div className="solar-hero-controls">
        <button
          type="button"
          className="hero-btn hero-btn--outline hero-btn--fullscreen"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
        >
          {isFullscreen ? "⛶" : "⛶"}
        </button>
      </div>

      <div className="solar-hero-content">
        <span className="hero-eyebrow hero-line">✧ Navagraha Cosmos ✧</span>

        <h1 className="hero-title hero-line">
          <span>Discover Your Universe.</span>
          <br />
          <span>Understand Your Destiny.</span>
        </h1>

        <p className="hero-text hero-line">
          Explore the ancient wisdom of Vedic astrology through the power of
          modern technology. The nine grahas await your discovery.
        </p>

        <div className="hero-actions">
          <Link
            to="/kundli"
            className="hero-cta hero-cta--primary magnetic-btn"
            onClick={closePanel}
          >
            <span className="cta-label">Generate Your Kundli</span>
            <span className="cta-arrow">→</span>
          </Link>

          <Link
            to="/horoscope"
            className="hero-cta hero-cta--ghost magnetic-btn"
            onClick={closePanel}
          >
            <span className="cta-label">Explore Your Cosmos</span>
            <span className="cta-arrow">→</span>
          </Link>
        </div>

        <div className="hero-scroll-cue">
          <span className="scroll-label">Scroll to explore</span>
          <div className="scroll-indicator">
            <span></span>
            <span></span>
            <span></span>
          </div>
        </div>
      </div>

      {/* Graha info panel — slides in when a planet is selected. */}
      {selectedGraha && graha && (
        <div
          className="graha-panel"
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label={`Graha details: ${graha.title}`}
        >
          <button
            type="button"
            className="graha-panel-close"
            onClick={closePanel}
            aria-label="Close graha details"
          >
            ✕
          </button>

          <div className="graha-panel-body">
            <div
              className="graha-chip"
              style={{
                background:
                  "linear-gradient(135deg, " +
                  graha.color +
                  "22, " +
                  graha.color +
                  "08)",
                borderColor: graha.color + "44",
                color: graha.color,
              }}
            >
              {selectedGraha.graha}
            </div>

            <h2 className="graha-panel-title">{graha.title}</h2>
            <p className="graha-panel-meta">
              <span>{graha.element}</span> · <span>{graha.gem}</span>
            </p>

            <p className="graha-panel-desc">{graha.description}</p>

            <div className="graha-panel-actions">
              <Link
                to="/horoscope"
                className="graha-btn graha-btn--primary"
                onClick={closePanel}
              >
                Read {selectedGraha.name} Horoscope
              </Link>
              <Link
                to="/kundli"
                className="graha-btn graha-btn--ghost"
                onClick={closePanel}
              >
                Generate Kundli
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Hover tooltip — shows graha name under cursor. */}
      {hoveredGraha && !selectedGraha && (
        <div className="graha-tooltip" role="tooltip">
          {hoveredGraha}
        </div>
      )}
    </section>
  );
};

export default SolarSystemHero;
