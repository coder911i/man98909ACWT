import React, { useState, useEffect, useRef } from "react";
import "./ZodiacConstellations.css";

const CONSTELLATIONS = [
  { name: "Aries", symbol: "♈", dates: "Mar 21 – Apr 19", stars: 7, meaning: "The Ram — initiative, courage, leadership" },
  { name: "Taurus", symbol: "♉", dates: "Apr 20 – May 20", stars: 9, meaning: "The Bull — stability, determination, sensuality" },
  { name: "Gemini", symbol: "♊", dates: "May 21 – Jun 20", stars: 12, meaning: "The Twins — communication, duality, adaptability" },
  { name: "Cancer", symbol: "♋", dates: "Jun 21 – Jul 22", stars: 8, meaning: "The Crab — nurturing, intuition, protection" },
  { name: "Leo", symbol: "♌", dates: "Jul 23 – Aug 22", stars: 11, meaning: "The Lion — creativity, confidence, royalty" },
  { name: "Virgo", symbol: "♍", dates: "Aug 23 – Sep 22", stars: 14, meaning: "The Maiden — precision, service, analysis" },
  { name: "Libra", symbol: "♎", dates: "Sep 23 – Oct 22", stars: 6, meaning: "The Scales — balance, justice, harmony" },
  { name: "Scorpio", symbol: "♏", dates: "Oct 23 – Nov 21", stars: 10, meaning: "The Scorpion — transformation, intensity, mystery" },
  { name: "Sagittarius", symbol: "♐", dates: "Nov 22 – Dec 21", stars: 13, meaning: "The Archer — adventure, wisdom, exploration" },
  { name: "Capricorn", symbol: "♑", dates: "Dec 22 – Jan 19", stars: 9, meaning: "The Goat — ambition, discipline, mastery" },
  { name: "Aquarius", symbol: "♒", dates: "Jan 20 – Feb 18", stars: 11, meaning: "The Water Bearer — innovation, humanitarianism" },
  { name: "Pisces", symbol: "♓", dates: "Feb 19 – Mar 20", stars: 15, meaning: "The Fish — imagination, compassion, spirituality" },
];

const ZodiacConstellations = () => {
  const [selected, setSelected] = useState(CONSTELLATIONS[0]);
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let width, height;
    let particles = [];
    let lines = [];

    const resize = () => {
      width = canvas.width = canvas.offsetWidth || window.innerWidth;
      height = canvas.height = canvas.offsetHeight || 500;
      particles = [];
      const count = width < 768 ? 60 : 150;
      for (let i = 0; i < count; i += 1) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          r: Math.random() * 1.5 + 0.5,
          a: Math.random() * 0.8 + 0.2,
        });
      }
      // Draw constellation lines between the 12 zodiac positions.
      lines = [];
      const radius = Math.min(width, height) * 0.35;
      const cx = width / 2;
      const cy = height / 2;
      for (let i = 0; i < 12; i += 1) {
        const a1 = (i / 12) * Math.PI * 2;
        const a2 = ((i + 1) / 12) * Math.PI * 2;
        lines.push({
          x1: cx + Math.cos(a1) * radius,
          y1: cy + Math.sin(a1) * radius * 0.6,
          x2: cx + Math.cos(a2) * radius,
          y2: cy + Math.sin(a2) * radius * 0.6,
        });
      }
    };

    const draw = () => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      // Draw zodiac wheel lines.
      ctx.strokeStyle = "rgba(232, 185, 58, 0.15)";
      ctx.lineWidth = 1;
      lines.forEach((l) => {
        ctx.beginPath();
        ctx.moveTo(l.x1, l.y1);
        ctx.lineTo(l.x2, l.y2);
        ctx.stroke();
      });

      // Draw zodiac symbols on wheel.
      const radius = Math.min(width, height) * 0.35;
      const cx = width / 2;
      const cy = height / 2;
      CONSTELLATIONS.forEach((c, i) => {
        const a = (i / 12) * Math.PI * 2;
        const x = cx + Math.cos(a) * radius;
        const y = cy + Math.sin(a) * radius * 0.6;
        const active = c.name === selected.name;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.fillStyle = active ? "#e8b93a" : "rgba(255, 255, 255, 0.5)";
        ctx.font = active ? "24px serif" : "18px serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(c.symbol, 0, 0);
        ctx.restore();
      });

      // Draw particles.
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > width) p.vx = -p.vx;
        if (p.y < 0 || p.y > height) p.vy = -p.vy;
        p.a += 0.01;
        if (p.a > 1 || p.a < 0.2) p.vy = -p.vy;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.abs(Math.sin(p.a)) * 0.6 + 0.2})`;
        ctx.fill();
      });

      requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize);
    draw();
    return () => window.removeEventListener("resize", resize);
  }, [selected]);

  return (
    <section className="zodiac-constellations" aria-label="Zodiac Constellations">
      <div className="section-header">
        <div className="header-badge">✧ Celestial Map ✧</div>
        <h2>Zodiac Constellations</h2>
        <p>
          The twelve constellations of the zodiac wheel — archetypal forces that
          shape personality, destiny, and cosmic timing.
        </p>
      </div>

      <div className="constellation-layout">
        <div className="constellation-canvas">
          <canvas ref={canvasRef} className="zodiac-wheel" aria-hidden="true" />
          <div className="wheel-overlay">
            <span className="wheel-label">{selected.name}</span>
            <span className="wheel-symbol">{selected.symbol}</span>
          </div>
        </div>

        <div className="constellation-list">
          {CONSTELLATIONS.map((c) => (
            <button
              key={c.name}
              className={`constellation-item ${selected.name === c.name ? "active" : ""}`}
              onClick={() => setSelected(c)}
              aria-label={c.name}
            >
              <div className="constellation-symbol" style={{ color: selected.name === c.name ? "#e8b93a" : "#c7d3dc" }}>
                {c.symbol}
              </div>
              <div className="constellation-info">
                <h3>{c.name}</h3>
                <span className="constellation-dates">{c.dates}</span>
              </div>
              <span className="constellation-stars">✦ {c.stars}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="constellation-meaning">
        <div className="meaning-chip">{selected.meaning.split(" — ")[0]}</div>
        <h3>{selected.name} — {selected.symbol}</h3>
        <p>{selected.meaning.split(" — ")[1]}</p>
        <div className="meaning-dates">{selected.dates}</div>
      </div>
    </section>
  );
};

export default ZodiacConstellations;
