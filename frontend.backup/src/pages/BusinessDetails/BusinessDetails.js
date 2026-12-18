import React from "react";
import { Helmet } from "react-helmet-async";
import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import "./BusinessDetails.css";

// Every value below is taken from the pages this site already publishes — the
// Terms page and the Contact page agree on the registered office, and the footer
// and contact page agree on the support address.
//
// GSTIN is deliberately absent: it exists nowhere in the repository and cannot be
// derived (it carries a checksum and is issued by the GST Council). The row is
// rendered only when a real value is configured, so this page never prints a
// placeholder that looks like a tax registration.
const BUSINESS = {
  brand: "Astro Logical Solutions",
  registeredOffice: [
    "Shiva Aangan, Bachan Singh Colony",
    "Lane No 9",
    "Muzaffarnagar, Uttar Pradesh 251001",
    "India"
  ],
  email: "support@astrologicalsolutions.in",
  website: "astrologicalsolutions.in",
  gstin: ""
};

/**
 * Business and GST details (PRD "Legal pages — Business and GST details").
 */
const BusinessDetails = () => (
  <>
    <Helmet>
      <title>Business &amp; GST Details | Astro Logical Solutions</title>
      <meta
        name="description"
        content="Registered business details for Astro Logical Solutions, including our registered office and support contact."
      />
      <link rel="canonical" href="https://astrologicalsolutions.in/business-details" />
    </Helmet>

    <Header />

    <main className="business-details">
      <h1 className="bd-title">Business Details</h1>

      <section className="bd-block">
        <h2>Registered business</h2>
        <dl className="bd-list">
          <div>
            <dt>Trading name</dt>
            <dd>{BUSINESS.brand}</dd>
          </div>

          <div>
            <dt>Registered office</dt>
            <dd>
              {BUSINESS.registeredOffice.map((line) => (
                <span key={line} className="bd-line">{line}</span>
              ))}
            </dd>
          </div>

          <div>
            <dt>Support email</dt>
            <dd>
              <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>
            </dd>
          </div>

          <div>
            <dt>Website</dt>
            <dd>{BUSINESS.website}</dd>
          </div>

          {BUSINESS.gstin && (
            <div>
              <dt>GSTIN</dt>
              <dd>{BUSINESS.gstin}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className="bd-block">
        <h2>Invoices and GST</h2>
        <p>
          Every order is issued a tax invoice. If you need your GSTIN printed on the
          invoice, add it to your order details at checkout and we will include it.
        </p>
      </section>

      <section className="bd-block">
        <h2>Policies</h2>
        <p>
          Our <a href="/terms-and-conditions">Terms &amp; Conditions</a>,{" "}
          <a href="/privacy-policy">Privacy Policy</a>,{" "}
          <a href="/Shipping-Policy">Shipping Policy</a> and{" "}
          <a href="/refund-Policy">Refund &amp; Return Policy</a> describe how orders,
          delivery and refunds are handled.
        </p>
      </section>
    </main>

    <Footer />
  </>
);

export default BusinessDetails;
