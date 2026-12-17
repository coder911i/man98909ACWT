import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { useThreeScene } from "../../three/useThreeScene";
import "./CinematicHero.css";

const loadScene = () => import("../../three/cinematicHeroScene");

/**
 * Cinematic hero section: full-screen 3D canvas with a DOM content overlay.
 *
 * The canvas renders a carved rudraksha bead floating in a particle field with
 * pointer-driven parallax. The headline, subheadline and CTAs are ordinary DOM
 * elements so they remain selectable, translatable and SEO-friendly.
 *
 * Entrance animations use GSAP: the canvas fades in, the headline slides up,
 * the subheadline and buttons stagger in. Under `prefers-reduced-motion` the
 * animations are instantaneous.
 *
 * When WebGL is unavailable, `poster` mode renders a CSS stand-in so the hero
 * is never blank.
 */
const CinematicHero = () => {
  const { containerRef, canvasRef, poster, ready } = useThreeScene(loadScene);
  const contentRef = useRef(null);
  const ctaRefs = useRef([]);
  const [animated, setAnimated] = useState(false);

  // GSAP entrance: run once when the scene is ready.
  useEffect(() => {
    if (!ready || animated) return;

    const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dur = reduce ? 0 : 0.9;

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
          y: 40,
          duration: dur,
          ease: "power3.out",
        },
        "-=0.4"
      )
      .from(
        contentRef.current.querySelectorAll(".hero-line"),
        {
          opacity: 0,
          y: 20,
          duration: 0.5,
          stagger: 0.12,
          ease: "power2.out",
        },
        "-=0.3"
      )
      .from(
        contentRef.current.querySelectorAll(".hero-cta"),
        {
          opacity: 0,
          y: 20,
          duration: 0.5,
          stagger: 0.15,
          ease: "back.out(1.4)",
        },
        "-=0.2"
      );

    setAnimated(true);
  }, [ready, animated]);

  // Magnetic buttons: CTAs pull toward the cursor when nearby.
  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return undefined;

    const buttons = contentRef.current?.querySelectorAll(".hero-cta");
    if (!buttons?.length) return undefined;

    buttons.forEach((btn) => {
      ctaRefs.current.push(btn);

      const handleMove = (event) => {
        const rect = btn.getBoundingClientRect();
        const x = event.clientX - rect.left - rect.width / 2;
        const y = event.clientY - rect.top - rect.height / 2;
        const distance = Math.sqrt(x * x + y * y);
        const force = Math.max(0, 1 - distance / 120);

        if (force > 0) {
          gsap.to(btn, {
            x: -x * force * 0.4,
            y: -y * force * 0.4,
            duration: 0.5,
            ease: "power2.out",
          });
        } else {
          gsap.to(btn, { x: 0, y: 0, duration: 0.5, ease: "power2.out" });
        }
      };

      const handleLeave = () => {
        gsap.to(btn, { x: 0, y: 0, duration: 0.4, ease: "power2.out" });
      };

      btn.addEventListener("pointermove", handleMove);
      btn.addEventListener("pointerleave", handleLeave);

      return () => {
        btn.removeEventListener("pointermove", handleMove);
        btn.removeEventListener("pointerleave", handleLeave);
      };
    });

    return () => {
      buttons.forEach((btn) => {
        btn.removeEventListener("pointermove", () => {});
        btn.removeEventListener("pointerleave", () => {});
      });
    };
  }, []);

  return (
    <section
      className={`cinematic-hero${poster ? " cinematic-hero--poster" : ""} ${animated ? " hero-animated" : ""}`}
      ref={contentRef}
      aria-label="Hero"
    >
      <div
        className="cinematic-hero-stage"
        ref={containerRef}
        aria-hidden="true"
      >
        {ready && <canvas className="cinematic-hero-canvas" ref={canvasRef} />}
      </div>

      <div className="cinematic-hero-content">
        <span className="hero-eyebrow hero-line">✦ Authentic & Certified ✦</span>

        <h1 className="hero-title hero-line">
          <span>Rudraksha, gemstones</span>
          <br />
          <span>and Vedic consultations</span>
        </h1>

        <p className="hero-text hero-line">
          Explore Mukhi-wise Rudraksha, natural gemstones and Vedic
          consultations — each with origin, bead size and certification.
        </p>

        <div className="hero-actions">
          <Link to="/shop/rudraksha" className="hero-cta hero-cta--primary magnetic-btn">
            <span className="cta-label">Explore Products</span>
            <span className="cta-arrow">→</span>
          </Link>

          <Link to="/vaidik-vidhya" className="hero-cta hero-cta--ghost magnetic-btn">
            <span className="cta-label">Book a Consultation</span>
            <span className="cta-arrow">→</span>
          </Link>
        </div>

        <span className="hero-cue" aria-hidden="true">
          ↓
        </span>
      </div>
    </section>
  );
};

export default CinematicHero;
