import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { FaBars, FaUser, FaShoppingCart, FaGlobe, FaChevronDown } from "react-icons/fa";
import gsap from "gsap";
import "./CosmicNavbar.css";
import menuData from "../../components/Header/MenuData";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "react-i18next";
import { LANGUAGES } from "../../utils/pageTranslate";

const ZODIAC_SYMBOLS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"];

const CosmicNavbar = () => {
  const { cartCount, setIsCartOpen } = useCart();
  const { isLoggedIn } = useAuth();
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navRef = useRef(null);
  const [activeMenu, setActiveMenu] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const canvasRef = useRef(null);

  useEffect(() => {
    setActiveMenu(null);
  }, [location.pathname]);

  // Constellation background canvas animation.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let width, height;
    let stars = [];
    let lines = [];

    const resize = () => {
      width = canvas.width = canvas.offsetWidth || window.innerWidth;
      height = canvas.height = canvas.offsetHeight || 60;
      stars = [];
      for (let i = 0; i < (width < 768 ? 40 : 90); i += 1) {
        stars.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: Math.random() * 1.2 + 0.5,
          a: Math.random() * 0.6 + 0.2,
          da: (Math.random() - 0.5) * 0.02,
        });
      }
      // Build constellation lines between nearby stars.
      lines = [];
      for (let i = 0; i < stars.length; i += 1) {
        for (let j = i + 1; j < stars.length; j += 1) {
          const dx = stars[i].x - stars[j].x;
          const dy = stars[i].y - stars[j].y;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < 120) {
            lines.push({ i, j, d, opacity: 0 });
          }
        }
      }
    };

    const draw = () => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      // Animate star twinkle.
      stars.forEach((s) => {
        s.a += s.da;
        if (s.a > 0.7 || s.a < 0.2) s.da = -s.da;
      });

      // Draw constellation lines (mouse-proximity based would need pointer state;
      // static subtle lines are enough).
      lines.forEach((l) => {
        const s1 = stars[l.i];
        const s2 = stars[l.j];
        const alpha = Math.min(s1.a, s2.a) * 0.25;
        ctx.beginPath();
        ctx.moveTo(s1.x, s1.y);
        ctx.lineTo(s2.x, s2.y);
        ctx.strokeStyle = `rgba(232, 185, 58, ${alpha})`;
        ctx.lineWidth = 0.6;
        ctx.stroke();
      });

      // Draw stars.
      stars.forEach((s) => {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${s.a})`;
        ctx.fill();
      });

      requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize);
    draw();
    return () => {
      window.removeEventListener("resize", resize);
    };
  }, []);

  // Scroll effect: solidify background on scroll.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const changeLanguage = (lang) => {
    i18n.changeLanguage(lang);
    localStorage.setItem("language", lang);
  };

  const handleAccountClick = () => {
    if (isLoggedIn) {
      // navigate to account
    } else {
      // navigate to login
    }
  };

  return (
    <nav className={`cosmic-navbar ${scrolled ? "cosmic-navbar--scrolled" : ""}`} ref={navRef} aria-label="Main navigation">
      {/* Constellation canvas behind the navbar. */}
      <canvas ref={canvasRef} className="cosmic-nav-canvas" aria-hidden="true" />

      <div className="cosmic-nav-inner">
        {/* Offer bar. */}
        <div className="cosmic-offerbar">
          <div className="cosmic-offerbar-left">
            <FaGlobe className="cosmic-globe" aria-hidden="true" />
            <select
              className="cosmic-lang-select"
              value={i18n.language}
              onChange={(e) => changeLanguage(e.target.value)}
              aria-label="Select language"
            >
              {LANGUAGES.map(({ code, label }) => (
                <option key={code} value={code}>{label}</option>
              ))}
            </select>
          </div>
          <div className="cosmic-offerbar-center">{t("healthy")}</div>
        </div>

        {/* Main header row. */}
        <div className="cosmic-header-row">
          <div className="cosmic-logo-area" onClick={handleAccountClick}>
            <div className="cosmic-logo-mark">✦</div>
            <div className="cosmic-brand">
              <h2>Astro Logical™ Solutions</h2>
              <p>Healthy • Vedic • Lifestyle</p>
            </div>
          </div>

          <div className="cosmic-nav-spacer" />

          {/* Right actions. */}
          <div className="cosmic-actions">
            <button
              type="button"
              className="cosmic-icon-btn"
              onClick={handleAccountClick}
              aria-label="My Account"
            >
              <FaUser />
            </button>
            <button
              type="button"
              className="cosmic-icon-btn"
              onClick={() => setIsCartOpen(true)}
              aria-label={`Shopping cart, ${cartCount} items`}
            >
              <FaShoppingCart />
              {cartCount > 0 && <span className="cosmic-cart-badge">{cartCount}</span>}
            </button>
          </div>
        </div>

        {/* Nav links. */}
        <div className="cosmic-links">
          <button
            type="button"
            className="cosmic-mobile-menu"
            onClick={() => setIsOpen((p) => !p)}
            aria-label="Toggle menu"
          >
            <FaBars />
          </button>
          <ul className={`cosmic-link-list ${isOpen ? "cosmic-link-list--open" : ""}`}>
            {menuData.map((menu, index) => (
              <li key={index} className="cosmic-link-item">
                <Link
                  to={menu.link || "#"}
                  className="cosmic-nav-link"
                  onClick={(e) => {
                    if (menu.megaMenu) {
                      e.preventDefault();
                      setActiveMenu((p) => (p === index ? null : index));
                    } else {
                      setActiveMenu(null);
                      setIsOpen(false);
                    }
                  }}
                >
                  {menu.title}
                  {menu.megaMenu && <FaChevronDown className="cosmic-chevron" />}
                </Link>
                {menu.megaMenu && activeMenu === index && (
                  <div className="cosmic-mega-menu">
                    {menu.categories.map((cat, ci) => (
                      <div key={ci} className="cosmic-mega-category">
                        <h4>{cat.title}</h4>
                        {cat.items.map((item, ii) => (
                          <Link
                            key={ii}
                            to={item.link || `/shop/${cat.slug}/${item.slug}`}
                            className="cosmic-mega-item"
                            onClick={() => {
                              setActiveMenu(null);
                              setIsOpen(false);
                            }}
                          >
                            {item.title}
                          </Link>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Mobile panel. */}
      {isOpen && (
        <div
          className="cosmic-mobile-panel"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="cosmic-mobile-close"
            onClick={() => setIsOpen(false)}
            aria-label="Close menu"
          >
            ✕
          </button>
          <ul className="cosmic-mobile-list">
            {menuData.map((menu, index) => (
              <li key={index} className="cosmic-mobile-item">
                <Link
                  to={menu.link || "#"}
                  className="cosmic-mobile-link"
                  onClick={() => setIsOpen(false)}
                >
                  {menu.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </nav>
  );
};

export default CosmicNavbar;
