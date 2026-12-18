import React, { useState } from 'react';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useStore } from '../context/StoreContext';
import { SupportTicket } from '../types/store';

export const ContactPage: React.FC = () => {
  const { settings, profile, submitSupportTicket, tickets } = useStore();
  const [name, setName] = useState(profile.fullName);
  const [email, setEmail] = useState(profile.email);
  const [orderId, setOrderId] = useState('');
  const [message, setMessage] = useState('');
  const [submittedTicket, setSubmittedTicket] = useState<SupportTicket | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    const ticket = submitSupportTicket({
      name: name.trim(),
      email: email.trim(),
      orderId: orderId.trim() || undefined,
      message: message.trim() || 'Lab certification / order dispatch inquiry',
    });
    setSubmittedTicket(ticket);
    setMessage('');
  };

  return (
    <StorefrontLayout>
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl py-10 grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl">
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div>
            <span className="font-label text-label-sm text-light-primary uppercase">Help Centre</span>
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface mt-1">
              Contact Our Studio
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-2">
              Questions about lab certification, order dispatch, or product care? Our team responds within 24 hours.
            </p>
          </div>
          <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-6 flex flex-col gap-3">
            <h2 className="font-title text-title-md text-light-on-surface">Astro Logical™ Solutions</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">{settings.supportEmail}</p>
            <p className="font-body text-body-md text-light-on-surface-variant">{settings.dispatchAddress}</p>
          </div>

          {tickets.length > 0 && (
            <div className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-3">
              <h2 className="font-title text-title-md text-light-on-surface">Recent Tickets</h2>
              {tickets.map((t) => (
                <div key={t.id} className="rounded-lg bg-light-surface-container-low p-3 flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-mono-md text-light-primary">{t.id}</span>
                    <span className="font-label text-label-sm text-success">{t.status}</span>
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant line-clamp-2">{t.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-xl bg-light-surface border border-light-outline-variant p-6 md:p-8 flex flex-col gap-4 self-start">
          {!submittedTicket ? (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <h2 className="font-headline text-headline-md text-light-on-surface">Send a Support Request</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm">Your Name</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="rounded-md border border-light-outline-variant px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm">Email</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="rounded-md border border-light-outline-variant px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm">Order ID (Optional)</span>
                <input
                  type="text"
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  placeholder="#ALS-8942"
                  className="rounded-md border border-light-outline-variant px-4 py-2.5 font-mono text-mono-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm">Message</span>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How can we assist you?"
                  className="rounded-md border border-light-outline-variant px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                />
              </label>
              <button
                type="submit"
                className="self-start rounded-full bg-light-primary text-light-on-primary px-7 py-3 font-label text-label-lg hover:bg-light-secondary transition-colors"
              >
                Submit Request
              </button>
            </form>
          ) : (
            <div className="rounded-lg bg-light-primary-container p-6 flex flex-col gap-3">
              <span className="font-mono text-mono-md text-light-primary">Ticket {submittedTicket.id} Received</span>
              <h3 className="font-headline text-headline-md text-light-on-primary-container">
                Thank You for Reaching Out
              </h3>
              <p className="font-body text-body-md text-light-on-primary-container">
                We have sent a confirmation to {submittedTicket.email} and will reply within 1 business day.
              </p>
              <button
                type="button"
                onClick={() => setSubmittedTicket(null)}
                className="self-start mt-2 rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm hover:bg-light-secondary"
              >
                Submit Another Request
              </button>
            </div>
          )}
        </div>
      </main>
    </StorefrontLayout>
  );
};
