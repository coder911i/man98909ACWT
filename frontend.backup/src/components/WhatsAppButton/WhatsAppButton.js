import React from "react";
import { FaWhatsapp } from "react-icons/fa";
import { WHATSAPP_NUMBER, WHATSAPP_MESSAGE } from "../../constants/socialLinks";
import "./WhatsAppButton.css";

// Floating "chat on WhatsApp" button, fixed to the bottom-right corner.
export default function WhatsAppButton() {
  const href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`;

  return (
    <a
      className="wa-float"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
    >
      <span className="wa-label">Chat with us</span>
      <span className="wa-icon">
        <span className="wa-pulse" aria-hidden="true" />
        <span className="wa-pulse wa-pulse-2" aria-hidden="true" />
        <FaWhatsapp />
      </span>
    </a>
  );
}
