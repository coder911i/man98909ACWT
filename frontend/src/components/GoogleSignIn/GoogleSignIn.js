import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import "./GoogleSignIn.css";

// Set REACT_APP_GOOGLE_CLIENT_ID in the frontend .env — the same client ID the
// backend verifies the token against.
const CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID;
const SCRIPT_SRC = "https://accounts.google.com/gsi/client";

const loadScript = () =>
  new Promise((resolve, reject) => {
    if (window.google && window.google.accounts) return resolve();

    const existing = document.querySelector("script[data-gsi-loader]");
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Google script failed to load")));
      return;
    }

    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.setAttribute("data-gsi-loader", "true");
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Google script failed to load"));
    document.head.appendChild(script);
  });

/**
 * "Sign in with Google" button.
 *
 * Renders nothing when no client ID is configured, so a build without Google
 * credentials simply shows the password form instead of a dead button.
 */
const GoogleSignIn = ({ onSignedIn, onError }) => {
  const { loginWithGoogle } = useAuth();
  const holder = useRef(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (!CLIENT_ID) {
      setUnavailable(true);
      return undefined;
    }

    const handleCredential = async (response) => {
      try {
        const result = await loginWithGoogle(response.credential);
        if (onSignedIn) onSignedIn(result);
      } catch (error) {
        if (onError) onError(error.message || "Could not sign in with Google.");
      }
    };

    loadScript()
      .then(() => {
        if (cancelled || !holder.current || !window.google || !window.google.accounts) return;

        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: handleCredential,
        });

        window.google.accounts.id.renderButton(holder.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          width: 320,
        });
      })
      .catch(() => {
        if (!cancelled) setUnavailable(true);
      });

    return () => {
      cancelled = true;
    };
    // loginWithGoogle is stable for the life of the provider.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (unavailable) return null;

  return (
    <div className="google-signin">
      <div className="google-signin-divider">
        <span>or</span>
      </div>
      <div className="google-signin-button" ref={holder} />
    </div>
  );
};

export default GoogleSignIn;
