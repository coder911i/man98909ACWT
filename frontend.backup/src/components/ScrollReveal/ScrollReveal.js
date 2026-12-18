import React, { useEffect, useRef } from "react";
import gsap from "gsap";

/**
 * ScrollReveal — animates a section into view as the user scrolls.
 *
 * The section starts slightly below its final position and fades in, with an
 * optional subtle 3D tilt that reads as depth. Under `prefers-reduced-motion`
 * the animation is skipped entirely so the section just appears.
 *
 * ScrollTrigger instances are killed on unmount to prevent memory leaks.
 *
 * ScrollTrigger is imported dynamically inside useEffect so the subpath
 * `gsap/ScrollTrigger` (which CRA/Jest cannot resolve statically) only loads
 * in the browser. In test/jsdom the component renders children without
 * animation.
 */
const ScrollReveal = ({ children, variant = "fade", once = true }) => {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduce) {
      el.style.opacity = "1";
      el.style.transform = "none";
      return undefined;
    }

    let cleanup = () => {};

    import("gsap/ScrollTrigger")
      .then((module) => {
        const ScrollTrigger = module.default || module.ScrollTrigger;
        gsap.registerPlugin(ScrollTrigger);

        const fromProps =
          variant === "fade-3d"
            ? { y: 60, rotationX: 15, opacity: 0, transformPerspective: 1000 }
            : { y: 40, opacity: 0 };

        gsap.from(el, {
          scrollTrigger: {
            trigger: el,
            start: "top 85%",
            end: "bottom 60%",
            toggleActions:
              once ? "play none none none" : "play none reverse none",
            once,
          },
          ...fromProps,
          duration: 0.8,
          ease: "power3.out",
        });

        cleanup = () => {
          ScrollTrigger.getAll().forEach((trigger) => {
            if (trigger.trigger === el) trigger.kill();
          });
        };
      })
      .catch(() => {
        // ScrollTrigger unavailable or animation failed: render statically.
        el.style.opacity = "1";
        el.style.transform = "none";
      });

    return () => {
      cleanup();
    };
  }, [variant, once]);

  return <div ref={ref} className="scroll-reveal">{children}</div>;
};

export default ScrollReveal;
