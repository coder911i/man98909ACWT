import React from "react";
import { useParams, Link } from "react-router-dom";
import PlaceholderImg from "../../components/ProductImage/PlaceholderImg";
import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import servicesData from "../../data/servicesData";
import "../pages/VaidikVidhya/CourseDetail.css";

const ServiceDetail = () => {
  const { slug } = useParams();

  const service = servicesData.find(
    (item) => item.slug === slug
  );

  if (!service) {
    return (
      <>
        <Header />

        <div className="service-not-found">
          <h2>Service Not Found</h2>
        </div>

        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />

      {/* Hero */}

      <section className="service-hero">

        <div className="service-container">

          <div className="service-left">

            <span className="service-tag">
              VAIDIK VIDHYA™
            </span>

            <h1>{service.title}</h1>

            <p>{service.shortDescription}</p>

            <div className="service-price">

              <h2>{service.price}</h2>

              <span>Professional Consultation</span>

            </div>

            <Link
              to="/contact"
              className="service-btn"
            >
              Book Consultation
            </Link>

          </div>

          <div className="service-right">

            <PlaceholderImg slot="service-detail"
              src={service.image}
              alt={service.title}
            />

          </div>

        </div>

      </section>

      {/* Overview */}

      <section className="service-about">

        <div className="service-container">

          <div className="section-title">

            <span>Overview</span>

            <h2>About This Consultation</h2>

          </div>

          <p>{service.description}</p>

        </div>

      </section>

      {/* Includes */}

      <section className="service-feature">

        <div className="service-container">

          <div className="section-title">

            <span>Included</span>

            <h2>What You'll Get</h2>

          </div>

          <div className="service-grid">

            {service.features.map((item, index) => (

              <div
                className="service-card"
                key={index}
              >

                ✔ {item}

              </div>

            ))}

          </div>

        </div>

      </section>

      {/* Process */}

      <section className="consult-process">

        <div className="service-container">

          <div className="section-title">

            <span>Process</span>

            <h2>Consultation Process</h2>

          </div>

          <div className="process-grid">

            <div className="process-card">
              <h3>1</h3>
              <h4>Book Appointment</h4>
              <p>Select your preferred consultation slot.</p>
            </div>

            <div className="process-card">
              <h3>2</h3>
              <h4>Share Details</h4>
              <p>Provide birth details or required information.</p>
            </div>

            <div className="process-card">
              <h3>3</h3>
              <h4>Consultation</h4>
              <p>Talk directly with our expert astrologer.</p>
            </div>

            <div className="process-card">
              <h3>4</h3>
              <h4>Remedies</h4>
              <p>Receive practical remedies and guidance.</p>
            </div>

          </div>

        </div>

      </section>

      {/* Pricing */}

      <section className="service-pricing">

        <div className="service-container">

          <div className="pricing-box">

            <h2>{service.price}</h2>

            <h4>{service.title}</h4>

            <p>

              One-to-one consultation with expert guidance,
              personalized remedies and recommendations.

            </p>

            <Link
              to="/contact"
              className="service-btn"
            >
              Book Now
            </Link>

          </div>

        </div>

      </section>

      {/* FAQ */}

      <section className="service-faq">

        <div className="service-container">

          <div className="section-title">

            <span>FAQ</span>

            <h2>Frequently Asked Questions</h2>

          </div>

          <div className="faq-item">
            <h4>How long is the consultation?</h4>
            <p>Usually 30–60 minutes depending on the selected plan.</p>
          </div>

          <div className="faq-item">
            <h4>Will I receive remedies?</h4>
            <p>Yes, personalized remedies are provided after analysis.</p>
          </div>

          <div className="faq-item">
            <h4>Is online consultation available?</h4>
            <p>Yes, consultations are available via phone or video call.</p>
          </div>

        </div>

      </section>

      {/* CTA */}

      <section className="service-cta">

        <div className="service-container">

          <h2>Ready to Transform Your Life?</h2>

          <p>
            Book your consultation today and receive
            personalized Vedic guidance from our experts.
          </p>

          <Link
            to="/contact"
            className="service-btn"
          >
            Schedule Consultation
          </Link>

        </div>

      </section>

      <Footer />
    </>
  );
};

export default ServiceDetail;