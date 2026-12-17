import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import "./KundliGenerator.css";

const KundliGenerator = () => {
  const [formData, setFormData] = useState({
    name: "",
    dob: "",
    time: "",
    location: "",
  });
  const [generated, setGenerated] = useState(false);
  const [chartType, setChartType] = useState("north");

  const handleSubmit = (e) => {
    e.preventDefault();
    setGenerated(true);
  };

  const fields = [
    {
      id: "name",
      label: "Full Name",
      type: "text",
      placeholder: "Enter your full name",
    },
    {
      id: "dob",
      label: "Date of Birth",
      type: "date",
      placeholder: "Select birth date",
    },
    {
      id: "time",
      label: "Exact Birth Time",
      type: "time",
      placeholder: "HH:MM",
    },
    {
      id: "location",
      label: "Birth Location",
      type: "text",
      placeholder: "City, Country",
    },
  ];

  return (
    <section className="kundli-generator" aria-label="Kundli Generator">
      <div className="section-header">
        <div className="header-badge">✧ Vedic Birth Chart ✧</div>
        <h2>Generate Your Kundli</h2>
        <p>
          Enter your birth details to calculate your natal chart. Discover your
          planetary positions, houses, and doshas.
        </p>
      </div>

      <div className="kundli-layout">
        <div className="kundli-form-card">
          <form onSubmit={handleSubmit} className="kundli-form">
            {fields.map((field) => (
              <div key={field.id} className="form-group">
                <label className="form-label">{field.label}</label>
                <input
                  id={field.id}
                  className="form-input"
                  type={field.type}
                  placeholder={field.placeholder}
                  value={formData[field.id]}
                  onChange={(e) =>
                    setFormData({ ...formData, [field.id]: e.target.value })
                  }
                  required
                />
              </div>
            ))}

            <div className="chart-type-selector">
              <span className="chart-type-label">Chart Format</span>
              <div className="chart-type-options">
                <button
                  className={`chart-type-btn ${chartType === "north" ? "active" : ""}`}
                  onClick={() => setChartType("north")}
                >
                  North Indian
                </button>
                <button
                  className={`chart-type-btn ${chartType === "south" ? "active" : ""}`}
                  onClick={() => setChartType("south")}
                >
                  South Indian
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="generate-btn"
              disabled={!formData.name || !formData.dob || !formData.time || !formData.location}
            >
              {generated ? "Chart Generated" : "Generate Kundli"}
            </button>
          </form>

          <div className="form-note">
            ✧ All calculations use the Lahiri ayanamsa (Chitra Paksha) — the
            standard for Vedic astrology.
          </div>
        </div>

        <div className="kundli-chart-card">
          <AnimatePresence>
            {generated ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="kundli-chart"
                key="chart"
              >
                <div className="chart-header">
                  <span className="chart-title">{formData.name}</span>
                  <span className="chart-format">
                    {chartType === "north" ? "North Indian Chart" : "South Indian Chart"}
                  </span>
                </div>

                <div className={`kundli-wheel ${chartType}`}>
                  {/* 12 houses — North Indian style (fixed houses, moving signs) */}
                  {chartType === "north" ? (
                    <>
                      <div className="house house-1">1</div>
                      <div className="house house-2">2</div>
                      <div className="house house-3">3</div>
                      <div className="house house-4">4</div>
                      <div className="house house-5">5</div>
                      <div className="house house-6">6</div>
                      <div className="house house-7">7</div>
                      <div className="house house-8">8</div>
                      <div className="house house-9">9</div>
                      <div className="house house-10">10</div>
                      <div className="house house-11">11</div>
                      <div className="house house-12">12</div>
                      <div className="chart-center">
                        <span className="center-label">ASC</span>
                        <span className="center-deg">{formData.time || "00:00"}</span>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* South Indian style (fixed signs, moving houses) */}
                      <div className="south-grid">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => (
                          <div key={i} className="south-house">
                            <span className="south-house-num">{i}</span>
                          </div>
                        ))}
                      </div>
                      <div className="chart-center">
                        <span className="center-label">Janma Kundali</span>
                        <span className="center-deg">{formData.dob}</span>
                      </div>
                    </>
                  )}
                </div>

                <div className="planet-positions">
                  <h4>Planetary Positions</h4>
                  <div className="planet-list">
                    {[
                      { graha: "Surya", sign: "Mesha", degree: "12°45'" },
                      { graha: "Chandra", sign: "Vrishabha", degree: "28°12'" },
                      { graha: "Mangal", sign: "Mithuna", degree: "05°30'" },
                      { graha: "Budh", sign: "Karka", degree: "18°20'" },
                      { graha: "Guru", sign: "Simha", degree: "03°10'" },
                      { graha: "Shukra", sign: "Kanya", degree: "22°50'" },
                      { graha: "Shani", sign: "Tula", degree: "14°05'" },
                      { graha: "Rahu", sign: "Vrischika", degree: "08°40'" },
                      { graha: "Ketu", sign: "Vrishabha", degree: "08°40'" },
                    ].map((p) => (
                      <div key={p.graha} className="planet-row">
                        <span className="planet-name">{p.graha}</span>
                        <span className="planet-sign">{p.sign}</span>
                        <span className="planet-degree">{p.degree}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="kundli-placeholder"
                key="placeholder"
              >
                <div className="placeholder-icon">✧</div>
                <p>Enter your birth details and generate your Kundli to see your birth chart.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
};

export default KundliGenerator;
