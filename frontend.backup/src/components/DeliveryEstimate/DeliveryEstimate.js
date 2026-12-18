import React, { useState } from "react";
import BASE_URL from "../../config";
import "./DeliveryEstimate.css";

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
};

/**
 * Delivery estimate by PIN code (PRD product feature 11).
 *
 * The dates come from the server, which already knows the courier rules and the
 * dispatch window. Nothing is calculated here — a "3-5 days" guess in the browser
 * would disagree with what checkout promises.
 */
const DeliveryEstimate = () => {
  const [pin, setPin] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  const check = async (event) => {
    event.preventDefault();
    setError("");
    setResult(null);

    if (!/^\d{6}$/.test(pin.trim())) {
      setError("Enter a 6-digit PIN code.");
      return;
    }

    setChecking(true);
    try {
      const response = await fetch(`${BASE_URL}/settings/pincode/${pin.trim()}`);
      const data = await response.json().catch(() => ({}));

      if (response.ok && data.data) setResult(data.data);
      else setError("Could not check this PIN code right now.");
    } catch {
      setError("Could not check this PIN code right now.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <section className="delivery-estimate" aria-labelledby="delivery-title">
      <h3 id="delivery-title" className="de-title">Delivery</h3>

      <form className="de-form" onSubmit={check}>
        <label className="de-label" htmlFor="de-pin">Check your PIN code</label>
        <div className="de-row">
          <input
            id="de-pin"
            className="de-input"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))}
            placeholder="251001"
          />
          <button type="submit" className="de-button" disabled={checking}>
            {checking ? "Checking..." : "Check"}
          </button>
        </div>
      </form>

      {error && <p className="de-error" role="alert">{error}</p>}

      {result && (
        <p className={`de-result ${result.serviceable ? "de-result--ok" : "de-result--no"}`} role="status">
          {result.serviceable && result.deliveryFrom
            ? `Delivered between ${formatDate(result.deliveryFrom)} and ${formatDate(result.deliveryTo)}`
            : result.reason || "We do not deliver to this PIN code yet."}
        </p>
      )}
    </section>
  );
};

export default DeliveryEstimate;
