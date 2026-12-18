import React, { useEffect, useState } from 'react';
import { SmartImage } from '../components/SmartImage';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useStore } from '../context/StoreContext';
import { NAVAGRAHA_DATA } from '../data/seedData';

export const SolarSystemPage: React.FC = () => {
  const { navigate } = useStore();
  const [selectedKey, setSelectedKey] = useState('surya');
  const [paused, setPaused] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (paused) return;
    let raf = 0;
    let start = performance.now();
    const loop = (now: number) => {
      setTick((now - start) / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [paused]);

  const active = NAVAGRAHA_DATA.find((g) => g.key === selectedKey) ?? NAVAGRAHA_DATA[0];

  return (
    <StorefrontLayout>
      <main className="flex-1 bg-dark-surface text-dark-on-surface py-10 px-gutter-md md:px-gutter-xl">
        <div className="max-w-[1280px] mx-auto flex flex-col gap-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <button
                type="button"
                onClick={() => navigate('navagraha')}
                className="inline-flex items-center gap-1.5 font-label text-label-sm text-solar-gold hover:underline mb-2"
              >
                <span className="material-symbols-outlined text-label-sm" aria-hidden="true">
                  arrow_back
                </span>
                Back to Navagraha Hub
              </button>
              <h1 className="font-display text-display-md-mobile md:text-display-md text-dark-on-surface">
                Navagraha Cosmic Orrery
              </h1>
              <p className="font-body text-body-md text-dark-on-surface-variant mt-1">
                Select any celestial body in orbit to inspect its Jyotish telemetry and aligned remedy.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="rounded-full border border-dark-outline-variant bg-dark-surface-container-low px-5 py-2.5 font-label text-label-sm text-dark-on-surface hover:border-solar-gold"
            >
              {paused ? 'Resume Orbits' : 'Pause Orbits'}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Interactive SVG Orbital Orrery */}
            <div className="lg:col-span-7 rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-4 flex items-center justify-center overflow-hidden">
              <svg viewBox="-270 -270 540 540" className="w-full max-w-[520px] aspect-square">
                <defs>
                  <radialGradient id="suryaGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#FFD66B" stopOpacity="1" />
                    <stop offset="60%" stopColor="#D8B45B" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#080D20" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <circle cx="0" cy="0" r="36" fill="url(#suryaGlow)" />
                {NAVAGRAHA_DATA.slice(1).map((g, idx) => (
                  <circle
                    key={g.key}
                    cx="0"
                    cy="0"
                    r={g.orbitRadius}
                    fill="none"
                    stroke={selectedKey === g.key ? '#FFD66B' : '#283237'}
                    strokeWidth={selectedKey === g.key ? 1.5 : 1}
                    strokeDasharray={idx > 5 ? '4 4' : undefined}
                  />
                ))}

                {NAVAGRAHA_DATA.map((g, idx) => {
                  const angle = idx === 0 ? 0 : (tick / g.orbitSpeed) * Math.PI * 2 + idx * 0.9;
                  const x = idx === 0 ? 0 : Math.cos(angle) * g.orbitRadius;
                  const y = idx === 0 ? 0 : Math.sin(angle) * g.orbitRadius;
                  const isSel = selectedKey === g.key;
                  const r = idx === 0 ? 18 : 9;
                  return (
                    <g
                      key={g.key}
                      transform={`translate(${x}, ${y})`}
                      onClick={() => setSelectedKey(g.key)}
                      className="cursor-pointer"
                    >
                      {isSel && <circle r={r + 6} fill="none" stroke="#FFD66B" strokeWidth="1.5" />}
                      <circle r={r} fill={g.planetHex} />
                      <text
                        y={r + 13}
                        textAnchor="middle"
                        fill={isSel ? '#FFD66B' : '#BDC8CF'}
                        fontSize="10"
                        fontFamily="Raleway, sans-serif"
                        fontWeight="600"
                      >
                        {g.name}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Selected Graha Details */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-dark-primary-container text-solar-gold px-3 py-1 font-label text-label-sm">
                    {active.tag}
                  </span>
                  <span className="font-mono text-mono-md text-dark-on-surface-variant">{active.metal}</span>
                </div>
                <h2 className="font-display text-headline-lg text-dark-on-surface">{active.title}</h2>
                <p className="font-body text-body-md text-dark-on-surface-variant">{active.desc}</p>
                <div className="rounded-lg bg-dark-surface-container p-4 border border-dark-outline-variant">
                  <span className="font-label text-label-sm text-solar-gold uppercase">Beej Mantra</span>
                  <p className="font-mono text-mono-md text-dark-on-surface mt-1">{active.mantra}</p>
                </div>
              </div>

              <div className="rounded-xl bg-light-surface text-light-on-surface p-5 flex items-center gap-4">
                <SmartImage
                  imageKey={active.imageKey}
                  alt={active.prodName}
                  className="w-20 h-20 rounded-lg object-cover shrink-0"
                />
                <div className="flex flex-col gap-1 min-w-0 flex-1">
                  <span className="font-label text-label-sm text-light-primary uppercase">Aligned Remedy</span>
                  <h3 className="font-title text-title-md">{active.prodName}</h3>
                  <span className="font-mono text-mono-md text-light-on-surface-variant">{active.prodPrice}</span>
                  <button
                    type="button"
                    onClick={() => navigate('product', { productId: active.prodId })}
                    className="mt-1 rounded-full bg-light-primary text-light-on-primary px-4 py-1.5 font-label text-label-sm self-start hover:bg-light-secondary"
                  >
                    Inspect Artifact
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </StorefrontLayout>
  );
};
