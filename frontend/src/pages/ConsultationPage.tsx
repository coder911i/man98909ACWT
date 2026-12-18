import React, { useEffect, useState } from 'react';
import { SmartImage } from '../components/SmartImage';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../data/seedData';
import {
  ConsultationBooking,
  ConsultationMode,
  ConsultationServiceType,
} from '../types/store';

export const ConsultationPage: React.FC = () => {
  const {
    consultationServices,
    consultants,
    consultationSlots,
    blockedDates,
    selectedConsultationService,
    profile,
    bookConsultation,
    navigate,
  } = useStore();

  const visibleServices = consultationServices.filter((s) => s.visible);
  const [activeService, setActiveService] = useState<ConsultationServiceType>(selectedConsultationService || 'Astrology');
  useEffect(() => {
    setActiveService(selectedConsultationService);
  }, [selectedConsultationService]);

  const serviceObj = visibleServices.find((s) => s.id === activeService) ?? visibleServices[0];
  const matchingConsultants = consultants.filter((c) => c.expertise.includes(activeService));
  const [consultantId, setConsultantId] = useState<string>(matchingConsultants[0]?.id ?? consultants[0]?.id ?? '');

  useEffect(() => {
    if (matchingConsultants.length > 0 && !matchingConsultants.some((c) => c.id === consultantId)) {
      setConsultantId(matchingConsultants[0].id);
    }
  }, [activeService, matchingConsultants, consultantId]);

  const [selectedDate, setSelectedDate] = useState<string>('2026-12-26');
  const [slotLabel, setSlotLabel] = useState<string>(consultationSlots[0]?.timeLabel ?? '10:30 AM – 11:15 AM');
  const [mode, setMode] = useState<ConsultationMode>(serviceObj?.modes[0] ?? 'Video');
  const [paymentMode, setPaymentMode] = useState<'Online Gateway' | 'Enquiry Only'>('Online Gateway');

  const [customerName, setCustomerName] = useState(profile.fullName || '');
  const [customerPhone, setCustomerPhone] = useState(profile.phone || '');
  const [customerEmail, setCustomerEmail] = useState(profile.email || '');
  const [birthDate, setBirthDate] = useState('');
  const [birthTime, setBirthTime] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [question, setQuestion] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(true);
  const [isCustomRequest, setIsCustomRequest] = useState(false);
  const [customNotes, setCustomNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<ConsultationBooking | null>(null);

  const isDateBlocked = blockedDates.includes(selectedDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!customerName.trim() || !customerPhone.trim() || !customerEmail.trim()) {
      setErrorMsg('Please enter your name, mobile number, and email for appointment confirmation & reminders.');
      return;
    }
    if (isDateBlocked) {
      setErrorMsg('The selected date is blocked on the studio calendar. Please choose another available date.');
      return;
    }
    if (!privacyConsent) {
      setErrorMsg('Please acknowledge the DPDP privacy notice so we can store your birth chart details securely.');
      return;
    }

    const chosenConsultant = consultants.find((c) => c.id === consultantId) ?? consultants[0];
    const booking = bookConsultation({
      service: activeService,
      consultantId: chosenConsultant.id,
      consultantName: chosenConsultant.name,
      date: selectedDate,
      slotLabel,
      mode,
      fee: serviceObj?.price ?? 1100,
      paymentMode,
      paymentStatus: paymentMode === 'Online Gateway' ? 'Paid' : 'Enquiry Pending',
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerEmail: customerEmail.trim(),
      birthDetails: {
        birthDate: birthDate || 'Not provided',
        birthTime: birthTime || 'Approximate',
        birthPlace: birthPlace || 'India',
        question: question.trim() || 'Comprehensive birth chart & remedy review',
        privacyConsent,
      },
      isCustomRequest,
      customNotes: isCustomRequest ? customNotes.trim() : undefined,
    });
    setConfirmedBooking(booking);
  };

  return (
    <StorefrontLayout>
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl py-10 flex flex-col gap-10">
        {/* Hero */}
        <section className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-6 md:p-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="font-label text-label-sm text-light-primary uppercase">
              Vaidik Vidhya Advisory
            </span>
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface mt-1">
              Astrology, Numerology &amp; Vastu Consultations
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-2">
              Separate, transparent advisory sessions by seasoned Vaidik scholars. Birth data is protected under our
              Privacy Policy; consultations offer traditional chart guidance without guaranteed-outcome claims.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate('navagraha')}
              className="rounded-full border border-light-outline-variant bg-light-surface px-4 py-2 font-label text-label-sm hover:bg-light-primary-container"
            >
              Navagraha Guide
            </button>
            <button
              type="button"
              onClick={() => navigate('solar-system')}
              className="rounded-full border border-light-outline-variant bg-light-surface px-4 py-2 font-label text-label-sm hover:bg-light-primary-container"
            >
              3D Transit Map
            </button>
          </div>
        </section>

        {/* Service Selector Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {visibleServices.map((svc) => {
            const active = svc.id === activeService;
            return (
              <button
                key={svc.id}
                type="button"
                onClick={() => {
                  setActiveService(svc.id);
                  setMode(svc.modes[0]);
                }}
                className={`rounded-xl border p-5 text-left flex flex-col justify-between gap-3 transition-colors ${
                  active
                    ? 'border-light-primary bg-light-primary-container shadow-sm'
                    : 'border-light-outline-variant bg-light-surface hover:border-light-primary'
                }`}
              >
                <div>
                  <span className="font-mono text-mono-sm text-light-primary">{svc.durationMinutes} min · {svc.modes.join(' / ')}</span>
                  <h2 className="font-title text-title-lg text-light-on-surface mt-1">{svc.title}</h2>
                  <p className="font-body text-body-md text-light-on-surface-variant mt-1">{svc.description}</p>
                </div>
                <span className="font-mono text-mono-md font-semibold text-light-primary tabular-nums">
                  {formatINR(svc.price)}
                </span>
              </button>
            );
          })}
        </section>

        {confirmedBooking ? (
          <section className="rounded-xl border border-light-primary bg-light-surface p-8 flex flex-col gap-5 max-w-2xl mx-auto w-full text-center">
            <span className="w-14 h-14 mx-auto rounded-full bg-success/15 text-success flex items-center justify-center">
              <span className="material-symbols-outlined text-headline-md">event_available</span>
            </span>
            <div>
              <span className="font-mono text-mono-md text-light-primary">
                Booking {confirmedBooking.id} · {confirmedBooking.status}
              </span>
              <h2 className="font-headline text-headline-lg text-light-on-surface mt-1">
                {confirmedBooking.service} Session Recorded
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant mt-2">
                Confirmation and appointment reminders will be sent via Email, WhatsApp, and SMS. You can reschedule or
                cancel anytime from My Account &rarr; Consultation History.
              </p>
            </div>
            <div className="rounded-lg bg-light-surface-container-low p-4 text-left flex flex-col gap-2 font-body text-body-md">
              <div className="flex justify-between">
                <span className="text-light-on-surface-variant">Consultant</span>
                <span className="font-title text-title-md">{confirmedBooking.consultantName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-light-on-surface-variant">Schedule</span>
                <span className="font-mono text-mono-md">
                  {confirmedBooking.date} · {confirmedBooking.slotLabel} ({confirmedBooking.mode})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-light-on-surface-variant">Fee &amp; Status</span>
                <span className="font-mono text-mono-md">
                  {formatINR(confirmedBooking.fee)} · {confirmedBooking.paymentStatus}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('profile')}
                className="rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-label text-label-lg"
              >
                View in My Account
              </button>
              <button
                type="button"
                onClick={() => setConfirmedBooking(null)}
                className="rounded-full border border-light-outline-variant px-6 py-2.5 font-label text-label-lg"
              >
                Book Another Session
              </button>
            </div>
          </section>
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Consultant Profiles & Deliverables */}
            <aside className="lg:col-span-5 flex flex-col gap-5">
              <div className="rounded-xl border border-light-outline-variant bg-light-surface p-6 flex flex-col gap-4">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Select Your Consultant
                </h2>
                <div className="flex flex-col gap-3">
                  {consultants.map((c) => {
                    const selected = c.id === consultantId;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setConsultantId(c.id)}
                        className={`rounded-lg border p-4 text-left flex items-start gap-3 transition-colors ${
                          selected
                            ? 'border-light-primary bg-light-primary-container'
                            : 'border-light-outline-variant bg-light-surface-container-low'
                        }`}
                      >
                        <SmartImage imageKey={c.imageKey} alt={c.name} className="w-14 h-14 rounded-full object-cover shrink-0" />
                        <div className="min-w-0">
                          <h3 className="font-title text-title-md text-light-on-surface">{c.name}</h3>
                          <p className="font-mono text-mono-sm text-light-primary">
                            {c.experienceYears} yrs exp · {c.languages.join(', ')}
                          </p>
                          <p className="font-body text-body-md text-light-on-surface-variant mt-1">{c.bio}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {serviceObj && (
                <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-low p-6 flex flex-col gap-3">
                  <span className="font-label text-label-sm text-light-primary uppercase">Session Scope</span>
                  <h3 className="font-title text-title-lg text-light-on-surface">{serviceObj.title}</h3>
                  <ul className="list-disc pl-5 flex flex-col gap-1.5 font-body text-body-md text-light-on-surface-variant">
                    {serviceObj.deliverables.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>

            {/* Booking & Birth Details Form */}
            <form
              onSubmit={handleSubmit}
              className="lg:col-span-7 rounded-xl border border-light-outline-variant bg-light-surface p-6 md:p-8 flex flex-col gap-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Schedule &amp; Private Birth Details
                </h2>
                <label className="inline-flex items-center gap-2 font-label text-label-sm text-light-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isCustomRequest}
                    onChange={(e) => setIsCustomRequest(e.target.checked)}
                    className="rounded border-light-outline"
                  />
                  <span>Custom Consultation Request</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm">Consultation Date *</span>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="rounded-md border border-light-outline-variant px-3 py-2.5 font-mono text-mono-md"
                  />
                  {isDateBlocked && (
                    <span className="font-mono text-mono-sm text-error">Holiday / Blocked by Studio</span>
                  )}
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm">Available Time Slot *</span>
                  <select
                    value={slotLabel}
                    onChange={(e) => setSlotLabel(e.target.value)}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2.5 font-body text-body-md"
                  >
                    {consultationSlots.map((sl) => {
                      const full = sl.bookedCount >= sl.maxCapacity;
                      return (
                        <option key={sl.id} value={sl.timeLabel} disabled={full}>
                          {sl.timeLabel} ({sl.maxCapacity - sl.bookedCount} left)
                        </option>
                      );
                    })}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm">Mode *</span>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as ConsultationMode)}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2.5 font-body text-body-md"
                  >
                    {(serviceObj?.modes ?? ['Call', 'Video', 'In Person']).map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm">Your Name *</span>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm">Mobile / WhatsApp *</span>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm">Email *</span>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm">Date of Birth</span>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm">Time of Birth</span>
                  <input
                    type="time"
                    value={birthTime}
                    onChange={(e) => setBirthTime(e.target.value)}
                    className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm">Place of Birth</span>
                  <input
                    type="text"
                    value={birthPlace}
                    onChange={(e) => setBirthPlace(e.target.value)}
                    placeholder="City, State"
                    className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm">Key Question / Areas of Focus</span>
                <textarea
                  rows={3}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="e.g. Career alignment, mobile number compatibility, or home NE orientation..."
                  className="rounded-md border border-light-outline-variant px-3.5 py-2.5 font-body text-body-md"
                />
              </label>

              {isCustomRequest && (
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm">Custom Request Specifications</span>
                  <textarea
                    rows={2}
                    value={customNotes}
                    onChange={(e) => setCustomNotes(e.target.value)}
                    placeholder="Describe extended family charts, commercial Vastu blueprints, or preferred timing..."
                    className="rounded-md border border-light-outline-variant px-3.5 py-2 font-body text-body-md"
                  />
                </label>
              )}

              <div className="flex flex-wrap gap-3">
                {(['Online Gateway', 'Enquiry Only'] as const).map((pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => setPaymentMode(pm)}
                    className={`rounded-full border px-4 py-2 font-label text-label-sm ${
                      paymentMode === pm
                        ? 'border-light-primary bg-light-primary text-light-on-primary'
                        : 'border-light-outline-variant text-light-on-surface-variant'
                    }`}
                  >
                    {pm === 'Online Gateway'
                      ? `Pay Online Now (${formatINR(serviceObj?.price ?? 1100)})`
                      : 'Submit Enquiry First (Pay After Admin Review)'}
                  </button>
                ))}
              </div>

              <label className="flex items-start gap-2.5 font-body text-body-md text-light-on-surface-variant">
                <input
                  type="checkbox"
                  checked={privacyConsent}
                  onChange={(e) => setPrivacyConsent(e.target.checked)}
                  className="mt-1 rounded border-light-outline text-light-primary"
                />
                <span>
                  I consent to Astro Logical™ securely storing my birth &amp; query details under the{' '}
                  <button
                    type="button"
                    onClick={() => navigate('legal', { legalDoc: 'privacy' })}
                    className="text-light-primary underline"
                  >
                    India DPDP Act Privacy Policy
                  </button>
                  . Consultations provide traditional Vedic insight without guaranteed outcomes.
                </span>
              </label>

              {errorMsg && <p className="font-body text-body-md text-error">{errorMsg}</p>}

              <button
                type="submit"
                className="rounded-full bg-light-primary text-light-on-primary px-6 py-3 font-label text-label-lg hover:bg-light-secondary transition-colors self-start"
              >
                {paymentMode === 'Online Gateway'
                  ? `Confirm & Pay ${formatINR(serviceObj?.price ?? 1100)}`
                  : 'Submit Consultation Request'}
              </button>
            </form>
          </section>
        )}
      </main>
    </StorefrontLayout>
  );
};
