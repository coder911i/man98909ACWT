import React from "react";
import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="not-found-page">
      <div className="not-found-wrapper">
        <div className="not-found-content">
          <div className="not-found-code">404</div>
          <h1>Page Not Found</h1>
          <p>The page you're looking for doesn't exist or has been moved.</p>
          <Link to="/" className="home-btn">Return to Home</Link>
        </div>
      </div>
    </div>
  );
}
