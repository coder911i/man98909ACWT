import React, { useState } from "react";
import "./NewsletterSignup.css";
import { subscribeToNewsletter } from "../../api/newsletterApi";
import { trackNewsletterSignup } from "../../utils/analytics";

/**
 * Newsletter signup (PRD H1.10: present on the homepage AND in the footer).
 *
 * One component so both places behave identically — same validation, same
 * idempotent backend call, same analytics event with a different source label.
 * The backend is idempotent, so pressing Subscribe twice says "already on the
 * list" rather than failing.
 */
const NewsletterSignup = ({ source = "homepage", variant = "panel" }) => {
  const [email, setEmail] = useState("");
  const [state, setState] = useState({ status: "idle", message: "" });

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (state.status === "loading") return;

    const value = email.trim();
    if (!value) {
      setState({ status: "error", message: "Please enter your email address." });
      return;
    }

    setState({ status: "loading", message: "" });
    const result = await subscribeToNewsletter(value, source);

    if (result.ok) {
      trackNewsletterSignup(source);
      setState({ status: "success", message: "Thanks — you are subscribed." });
      setEmail("");
      return;
    }

    setState({
      status: "error",
      message: result.message || "Could not subscribe. Please try again."
    });
  };

  return (
    <section className={`newsletter newsletter--${variant}`} aria-labelledby="newsletter-heading">
      <h2 className="newsletter-heading" id="newsletter-heading">
        Stay in the loop
      </h2>
      <p className="newsletter-lede">
        New arrivals and Vedic notes, occasionally. No spam.
      </p>

      <form className="newsletter-form" onSubmit={handleSubmit} noValidate>
        <label className="newsletter-label" htmlFor={`newsletter-email-${source}`}>
          Email address
        </label>
        <div className="newsletter-row">
          <input
            id={`newsletter-email-${source}`}
            className="newsletter-input"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={state.status === "loading"}
          />
          <button
            type="submit"
            className="newsletter-submit"
            disabled={state.status === "loading"}
          >
            {state.status === "loading" ? "Subscribing..." : "Subscribe"}
          </button>
        </div>
      </form>

      {state.message && (
        <p
          className={`newsletter-message newsletter-message--${state.status}`}
          role={state.status === "error" ? "alert" : "status"}
        >
          {state.message}
        </p>
      )}
    </section>
  );
};

export default NewsletterSignup;
