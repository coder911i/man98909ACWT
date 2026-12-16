import React from "react";
import PlaceholderImg from "../../components/ProductImage/PlaceholderImg";

const PromiseSection = () => {
  return (
    <section className="promise-section">
      <div className="promise-container">

        {/* Left Image */}
        <div className="promise-image">
          <PlaceholderImg slot="benefits"
            src="https://cdn.shopify.com/s/files/1/0648/0514/2781/files/our_story_bannerimg_cp.jpg?v=1778493465"
            alt="Rudraksha"
          />

          <div className="trust-badge">
            <h3>8+</h3>
            <span>YEARS OF TRUST</span>
          </div>
        </div>

        {/* Right Content */}
        <div className="promise-content">
          <span className="sub-heading">
             BENEFITS OF OWNING THIS BEAD
          </span>
<br /><br />
          <h2>
            Not Just a Bead.
            <br />
            <span>A Sacred Commitment.</span>
          </h2>

          <p>
            Every Rudraksha travels through a rigorous journey of
            authenticity verification and spiritual energization before
            reaching you. More than an accessory, it is a powerful tool
            rooted in ancient wisdom.
          </p>

          <ul className="benefits-list">
            <li>
              <span>✔</span>
              <div>
                <strong>Stress & Anxiety Relief</strong> – Helps maintain healthy blood pressure and calms the nervous system through its bio-electric nature.
              </div>
            </li>

            <li>
              <span>✔</span>
              <div>
                <strong>Shield of Protection</strong> –  Acts as a protective cocoon against negative energies and external environmental stressors.
              </div>
            </li>

            <li>
              <span>✔</span>
              <div>
                <strong>Enhanced Concentration</strong> – A perfect tool for professionals, students, and spiritual seekers looking to deepen their focus.
              </div>
            </li>
          </ul>

          <button className="story-btn">
            OUR STORY
          </button>
        </div>

      </div>
    </section>
  );
};

export default PromiseSection;