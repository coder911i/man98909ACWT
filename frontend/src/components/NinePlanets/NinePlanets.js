import React, { useEffect, useState } from "react";
import { useThreeScene } from "../../three/useThreeScene";
import { GRAHA_NAMES } from "../../three/solarSystemHeroScene";
import "./NinePlanets.css";

const loadScene = () => import("../../three/solarSystemHeroScene");

const GRAHA_DETAILS = {
  Surya: { title: "Surya — The Sun", role: "Soul & Authority", element: "Fire", gem: "Ruby", color: "#ffd9a0" },
  Chandra: { title: "Chandra — The Moon", role: "Mind & Emotions", element: "Water", gem: "Pearl", color: "#ffffff" },
  Mangal: { title: "Mangal — Mars", role: "Courage & Action", element: "Fire", gem: "Coral", color: "#ff6b35" },
  Budh: { title: "Budh — Mercury", role: "Intellect & Speech", element: "Earth", gem: "Emerald", color: "#a8c0c0" },
  Guru: { title: "Guru — Jupiter", role: "Wisdom & Wealth", element: "Ether", gem: "Yellow Sapphire", color: "#ffd27f" },
  Shukra: { title: "Shukra — Venus", role: "Love & Beauty", element: "Water", gem: "Diamond", color: "#f8e7a1" },
  Shani: { title: "Shani — Saturn", role: "Discipline & Karma", element: "Air", gem: "Blue Sapphire", color: "#4a4e69" },
  Rahu: { title: "Rahu — North Node", role: "Desire & Innovation", element: "Air", gem: "Hessonite", color: "#2d3436" },
  Ketu: { title: "Ketu — South Node", role: "Detachment & Moksha", element: "Fire", gem: "Cat's Eye", color: "#6c5b7b" },
};

const NinePlanets = () => {
  const { containerRef, canvasRef, ready } = useThreeScene(loadScene);
  const [selected, setSelected] = useState("Surya");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleMove = (event) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      // Approximate selection by angle: map cursor to nearest graha position
      // based on the graha order around the zodiac.
      const angle = Math.atan2(y, x);
      const index = Math.round(((angle + Math.PI) / (Math.PI * 2)) * GRAHA_NAMES.length) % GRAHA_NAMES.length;
      const key = GRAHA_NAMES[index >= 0 ? index : index + GRAHA_NAMES.length];
      if (key !== selected) setSelected(key);
    };

    canvas.addEventListener("pointermove", handleMove);
    return () => canvas.removeEventListener("pointermove", handleMove);
  }, [selected, canvasRef]);

  const detail = GRAHA_DETAILS[selected];

  return (
    <section className="nine-planets" aria-label="Nine Planets Navagraha">
      <div className="section-header">
        <div className="header-badge">✧ Navagraha Mandala ✧</div>
        <h2>The Nine Grahas</h2>
        <p>
          The nine celestial bodies of Vedic astrology — each a cosmic force
          shaping destiny, karma, and consciousness.
        </p>
      </div>

      <div className="planets-layout">
        <div className="planets-scene">
          <div className="scene-stage" ref={containerRef} aria-hidden="true">
            {ready && <canvas className="scene-canvas" ref={canvasRef} />}
          </div>
          <div className="scene-overlay">
            <div className="selected-graha">
              <span className="graha-symbol" style={{ color: detail.color }}>
                {selected}
              </span>
              <div className="graha-info">
                <h3>{detail.title}</h3>
                <p>{detail.role}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="planets-grid">
          {GRAHA_NAMES.map((key) => {
            const d = GRAHA_DETAILS[key];
            const isSelected = key === selected;
            return (
              <button
                key={key}
                className={`graha-card ${isSelected ? "selected" : ""}`}
                onClick={() => setSelected(key)}
                aria-label={d.title}
              >
                <div className="graha-chip" style={{ background: d.color + "1a", color: d.color }}>
                  {d.gem}
                </div>
                <div className="graha-symbol">{key}</div>
                <h3>{d.title}</h3>
                <span className="graha-element">{d.element}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default NinePlanets;
