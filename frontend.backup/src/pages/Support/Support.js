import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { createTicket, getMyTickets, replyToTicket } from "../../api/supportApi";
import { WHATSAPP_NUMBER } from "../../constants/socialLinks";
import Footer from "../../components/Footer/Footer";
import "./Support.css";
import Seo from "../../seo/Seo";
import Loader from "../../components/Loader/Loader";

// The PRD asks for a WhatsApp link alongside the ticket form. The number comes
// from the same constant the footer uses — one source, never a second copy.

const SUPPORT_WHATSAPP = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
  "Hello Astro Logical Solutions, I need help with an order."
)}`;

const STATUS_COPY = {
  open: { label: "Open", tone: "pending" },
  pending: { label: "Awaiting your reply", tone: "pending" },
  resolved: { label: "Resolved", tone: "ok" },
  closed: { label: "Closed", tone: "muted" },
};

const formatWhen = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
};

/**
 * Customer support.
 *
 * A guest can raise a ticket — losing a problem report because someone did not
 * want an account is worse than a reply address we can use. Signed-in customers
 * additionally see their tickets and can reply.
 */
const Support = () => {
  const { accessToken } = useAuth();

  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(Boolean(accessToken));
  const [loadError, setLoadError] = useState("");

  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");

  const [replyDrafts, setReplyDrafts] = useState({});

  const load = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError("");
    const result = await getMyTickets(accessToken);
    if (result.ok) setTickets(result.data.tickets || []);
    else setLoadError(result.message || "Could not load your tickets.");
    setLoading(false);
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    setSuccess("");

    if (subject.trim().length < 4) return setFormError("Give the ticket a subject (at least 4 characters).");
    if (message.trim().length < 10) return setFormError("Describe the issue in at least 10 characters.");
    if (!accessToken && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      return setFormError("Enter a valid email so we can reply.");
    }

    setSubmitting(true);
    const result = await createTicket(
      {
        subject: subject.trim(),
        message: message.trim(),
        ...(accessToken ? {} : { email: email.trim() }),
      },
      accessToken
    );
    setSubmitting(false);

    if (result.ok) {
      setSuccess("Ticket raised. We will reply by email and here.");
      setSubject("");
      setMessage("");
      setEmail("");
      load();
    } else {
      setFormError(result.message || "Could not raise the ticket.");
    }
  };

  const sendReply = async (ticket) => {
    const draft = (replyDrafts[ticket.id] || "").trim();
    if (draft.length < 2) return;

    const result = await replyToTicket(ticket.id, draft, accessToken);
    if (result.ok) {
      setReplyDrafts((current) => ({ ...current, [ticket.id]: "" }));
      load();
    } else {
      setLoadError(result.message || "Could not send the reply.");
    }
  };

  return (
    <>
      <Seo title="Support" description="Get help with your order, delivery or consultation." path="/support" />
      <main className="support-page">
      <h1 className="support-title">Support</h1>
      <p className="support-lede">
        Raise a ticket and we will reply here and by email. Prefer to talk?{" "}
        <a href={SUPPORT_WHATSAPP} target="_blank" rel="noopener noreferrer">
          Message us on WhatsApp
        </a>
        .
      </p>

      <section className="support-card" aria-labelledby="support-form-title">
        <h2 id="support-form-title" className="support-card-title">Raise a ticket</h2>

        <form onSubmit={handleSubmit} noValidate>
          {!accessToken && (
            <>
              <label className="support-label" htmlFor="support-email">Your email</label>
              <input
                id="support-email"
                className="support-input"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
              />
            </>
          )}

          <label className="support-label" htmlFor="support-subject">Subject</label>
          <input
            id="support-subject"
            className="support-input"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            placeholder="What is this about?"
          />

          <label className="support-label" htmlFor="support-message">Message</label>
          <textarea
            id="support-message"
            className="support-textarea"
            rows={5}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Describe the problem, with the order number if it relates to one."
          />

          {formError && <p className="support-error" role="alert">{formError}</p>}
          {success && <p className="support-success" role="status">{success}</p>}

          <button type="submit" className="support-submit" disabled={submitting}>
            {submitting ? "Sending..." : "Raise ticket"}
          </button>
        </form>
      </section>

      {accessToken && (
        <section className="support-card" aria-labelledby="support-list-title">
          <h2 id="support-list-title" className="support-card-title">Your tickets</h2>

          {loading ? (
            <Loader label="Loading your tickets..." />
          ) : loadError ? (
            <p className="support-error" role="alert">{loadError}</p>
          ) : tickets.length === 0 ? (
            <p className="support-muted">You have not raised a ticket yet.</p>
          ) : (
            <ul className="support-list">
              {tickets.map((ticket) => {
                const copy = STATUS_COPY[ticket.status] || { label: ticket.status, tone: "muted" };
                const closed = ticket.status === "closed";
                return (
                  <li key={ticket.id} className="support-item">
                    <div className="support-item-head">
                      <strong className="support-subject">{ticket.subject}</strong>
                      <span className={`support-badge support-badge--${copy.tone}`}>{copy.label}</span>
                    </div>

                    <ul className="support-thread">
                      {(ticket.messages || []).map((entry) => (
                        <li key={entry.id} className={`support-msg support-msg--${entry.authorRole}`}>
                          <span className="support-msg-meta">
                            {entry.authorRole === "admin" ? "Support" : "You"} · {formatWhen(entry.createdAt)}
                          </span>
                          <p className="support-msg-body">{entry.body}</p>
                        </li>
                      ))}
                    </ul>

                    {!closed && (
                      <div className="support-reply">
                        <input
                          className="support-input"
                          placeholder="Add a reply"
                          aria-label={`Reply to ${ticket.subject}`}
                          value={replyDrafts[ticket.id] || ""}
                          onChange={(event) =>
                            setReplyDrafts((current) => ({ ...current, [ticket.id]: event.target.value }))
                          }
                        />
                        <button type="button" className="support-submit" onClick={() => sendReply(ticket)}>
                          Reply
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      </main>

      <Footer />
    </>
  );
};

export default Support;
