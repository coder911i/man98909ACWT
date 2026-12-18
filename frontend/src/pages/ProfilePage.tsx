import React, { useState } from 'react';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../data/seedData';
import { Address } from '../types/store';

export const ProfilePage: React.FC = () => {
  const {
    profile,
    updateProfile,
    signInWithGoogle,
    signInWithOtp,
    signOutCustomer,
    logoutAllDevices,
    addresses,
    addAddress,
    updateAddress,
    deleteAddress,
    consultations,
    consultationSlots,
    rescheduleConsultation,
    cancelConsultation,
    submitConsultationFeedback,
    podRequests,
    navigate,
  } = useStore();

  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone);
  const [email, setEmail] = useState(profile.email);
  const [emailUpdates, setEmailUpdates] = useState(profile.emailUpdates);
  const [profileSaved, setProfileSaved] = useState(false);

  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [authMsg, setAuthMsg] = useState<string | null>(null);

  const [editingAddress, setEditingAddress] = useState<Address | null>(null);
  const [addingAddress, setAddingAddress] = useState(false);
  const [addrLabel, setAddrLabel] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrStateCode, setAddrStateCode] = useState('DL');
  const [addrPincode, setAddrPincode] = useState('');
  const [addrDefault, setAddrDefault] = useState(false);

  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [newConsultDate, setNewConsultDate] = useState('2026-12-28');
  const [newConsultSlot, setNewConsultSlot] = useState(consultationSlots[0]?.timeLabel ?? '10:30 AM – 11:15 AM');

  const [feedbackBookingId, setFeedbackBookingId] = useState<string | null>(null);
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');

  const handleSaveProfile = () => {
    updateProfile({ ...profile, fullName, phone, email, emailUpdates });
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 3000);
  };

  const openAddModal = () => {
    setEditingAddress(null);
    setAddrLabel('');
    setAddrStreet('');
    setAddrCity('');
    setAddrState('');
    setAddrStateCode('DL');
    setAddrPincode('');
    setAddrDefault(false);
    setAddingAddress(true);
  };

  const openEditModal = (addr: Address) => {
    setAddingAddress(false);
    setEditingAddress(addr);
    setAddrLabel(addr.label);
    setAddrStreet(addr.street);
    setAddrCity(addr.city);
    setAddrState(addr.state);
    setAddrStateCode(addr.stateCode || 'DL');
    setAddrPincode(addr.pincode);
    setAddrDefault(addr.isDefault);
  };

  const saveAddressForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrLabel.trim() || !addrStreet.trim()) return;
    if (editingAddress) {
      updateAddress({
        ...editingAddress,
        label: addrLabel.trim(),
        street: addrStreet.trim(),
        city: addrCity.trim() || 'New Delhi',
        state: addrState.trim() || 'Delhi',
        stateCode: addrStateCode.trim().toUpperCase() || 'DL',
        pincode: addrPincode.trim() || '110001',
        isDefault: addrDefault,
      });
      setEditingAddress(null);
    } else {
      addAddress({
        label: addrLabel.trim(),
        street: addrStreet.trim(),
        city: addrCity.trim() || 'New Delhi',
        state: addrState.trim() || 'Delhi',
        stateCode: addrStateCode.trim().toUpperCase() || 'DL',
        pincode: addrPincode.trim() || '110001',
        isDefault: addrDefault,
      });
      setAddingAddress(false);
    }
  };

  return (
    <StorefrontLayout>
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl py-10 flex flex-col gap-8">
        {/* Account Banner + Quick Navigation to Account Modules */}
        <section className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="font-label text-label-sm text-light-primary uppercase">
              {profile.isSignedIn ? `Signed In via ${profile.authProvider}` : 'Guest Session'}
            </span>
            <h1 className="font-display text-display-md-mobile text-light-on-surface mt-0.5">
              My Account &amp; Dashboard
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Password-free Google OAuth (5% first sign-in offer) or mobile OTP login, consultation history, and session security.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate('orders')}
              className="rounded-full border border-light-outline-variant bg-light-surface px-4 py-2 font-label text-label-sm hover:bg-light-primary-container"
            >
              My Orders &amp; Invoices
            </button>
            <button
              type="button"
              onClick={() => navigate('wishlist')}
              className="rounded-full border border-light-outline-variant bg-light-surface px-4 py-2 font-label text-label-sm hover:bg-light-primary-container"
            >
              My Wishlist
            </button>
            <button
              type="button"
              onClick={() => navigate('product-on-demand')}
              className="rounded-full border border-light-outline-variant bg-light-surface px-4 py-2 font-label text-label-sm hover:bg-light-primary-container"
            >
              Product on Demand
            </button>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 7 Cols: Auth, Personal Info, Consultation History & Login Security */}
          <section className="lg:col-span-7 flex flex-col gap-6">
            {/* Password-Free Sign In Controls */}
            <div className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Password-Free Authentication
                </h2>
                {profile.googleFirstDiscountEligible && (
                  <span className="rounded-full bg-success/15 text-success px-3 py-1 font-label text-label-sm">
                    5% Google First Sign-In Discount Eligible
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    signInWithGoogle();
                    setAuthMsg('Signed in with Google OAuth. 5% first-order discount unlocked in checkout.');
                  }}
                  className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm hover:bg-light-secondary"
                >
                  Continue with Google OAuth
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(true);
                    setAuthMsg('OTP dispatched to mobile. Enter code 1234 to verify.');
                  }}
                  className="rounded-full border border-light-primary text-light-primary px-5 py-2 font-label text-label-sm"
                >
                  Verify Mobile OTP
                </button>
                {profile.isSignedIn && (
                  <button
                    type="button"
                    onClick={signOutCustomer}
                    className="rounded-full border border-light-outline-variant px-4 py-2 font-label text-label-sm text-light-on-surface-variant"
                  >
                    Sign Out
                  </button>
                )}
              </div>
              {otpSent && (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={4}
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="OTP (1234)"
                    className="w-36 rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (otpInput === '1234') {
                        signInWithOtp(phone, fullName);
                        setOtpSent(false);
                        setAuthMsg('Mobile OTP verified successfully.');
                      } else {
                        setAuthMsg('Use demo OTP code 1234.');
                      }
                    }}
                    className="rounded-full bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm"
                  >
                    Confirm OTP
                  </button>
                </div>
              )}
              {authMsg && <p className="font-mono text-mono-sm text-light-primary">{authMsg}</p>}
            </div>

            {/* Personal Info */}
            <div className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4">
              <h2 className="font-headline text-headline-md text-light-on-surface">Personal Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm">Full Name</span>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="rounded-md border border-light-outline-variant px-4 py-2.5 font-body text-body-md"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm">Phone Number</span>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="rounded-md border border-light-outline-variant px-4 py-2.5 font-mono text-mono-md"
                  />
                </label>
                <label className="flex flex-col gap-1.5 sm:col-span-2">
                  <span className="font-label text-label-sm">Email Address</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="rounded-md border border-light-outline-variant px-4 py-2.5 font-body text-body-md"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 font-body text-body-md text-light-on-surface-variant">
                <input
                  type="checkbox"
                  checked={emailUpdates}
                  onChange={(e) => setEmailUpdates(e.target.checked)}
                  className="rounded border-light-outline text-light-primary"
                />
                <span>Receive order dispatch &amp; Panchang updates</span>
              </label>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  className="rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-label text-label-lg"
                >
                  Save Profile
                </button>
                {profileSaved && <span className="font-mono text-mono-md text-success">Profile saved.</span>}
              </div>
            </div>

            {/* Consultation History & Self-Service Reschedule / Feedback */}
            <div className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Consultation History ({consultations.length})
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('astrology')}
                  className="rounded-full bg-light-primary text-light-on-primary px-4 py-1.5 font-label text-label-sm"
                >
                  + Book Consultation
                </button>
              </div>

              {consultations.map((b) => (
                <article key={b.id} className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-mono-sm text-light-primary">
                      {b.id} · {b.service} ({b.mode})
                    </span>
                    <span className="rounded-full bg-light-surface px-2.5 py-0.5 font-label text-label-sm border border-light-outline-variant">
                      {b.status}
                    </span>
                  </div>
                  <p className="font-title text-title-md">
                    {b.consultantName} — {b.date} · {b.slotLabel}
                  </p>
                  <p className="font-mono text-mono-sm text-light-on-surface-variant">
                    Fee: {formatINR(b.fee)} ({b.paymentStatus})
                  </p>

                  {rescheduleId === b.id && (
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <input
                        type="date"
                        value={newConsultDate}
                        onChange={(e) => setNewConsultDate(e.target.value)}
                        className="rounded-md border border-light-outline-variant bg-light-surface px-2.5 py-1.5 font-mono text-mono-sm"
                      />
                      <select
                        value={newConsultSlot}
                        onChange={(e) => setNewConsultSlot(e.target.value)}
                        className="rounded-md border border-light-outline-variant bg-light-surface px-2.5 py-1.5 font-body text-body-md"
                      >
                        {consultationSlots.map((sl) => (
                          <option key={sl.id} value={sl.timeLabel}>{sl.timeLabel}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          rescheduleConsultation(b.id, newConsultDate, newConsultSlot);
                          setRescheduleId(null);
                        }}
                        className="rounded-full bg-light-primary text-light-on-primary px-3 py-1 font-label text-label-sm"
                      >
                        Confirm
                      </button>
                    </div>
                  )}

                  {feedbackBookingId === b.id && (
                    <div className="flex flex-col gap-2 pt-2">
                      <div className="flex items-center gap-2">
                        <span className="font-label text-label-sm">Rating:</span>
                        {[1, 2, 3, 4, 5].map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setFeedbackRating(r)}
                            className={feedbackRating >= r ? 'text-light-primary' : 'text-light-outline'}
                          >
                            ★
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={feedbackComment}
                        onChange={(e) => setFeedbackComment(e.target.value)}
                        placeholder="Share post-session feedback..."
                        className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-1.5 font-body text-body-md"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          submitConsultationFeedback(b.id, feedbackRating, feedbackComment);
                          setFeedbackBookingId(null);
                          setFeedbackComment('');
                        }}
                        className="rounded-full bg-light-primary text-light-on-primary px-4 py-1.5 font-label text-label-sm self-start"
                      >
                        Submit Feedback
                      </button>
                    </div>
                  )}

                  {b.feedbackComment && (
                    <p className="font-body text-body-md text-success">
                      Feedback ({b.feedbackRating}★): “{b.feedbackComment}”
                    </p>
                  )}

                  {b.status !== 'Cancelled' && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setRescheduleId(rescheduleId === b.id ? null : b.id)}
                        className="font-label text-label-sm text-light-primary hover:underline"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => setFeedbackBookingId(feedbackBookingId === b.id ? null : b.id)}
                        className="font-label text-label-sm text-light-primary hover:underline"
                      >
                        Leave Feedback
                      </button>
                      <button
                        type="button"
                        onClick={() => cancelConsultation(b.id)}
                        className="font-label text-label-sm text-error hover:underline"
                      >
                        Cancel Booking
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>

            {/* Login Security & Multi-Device Logout */}
            <div className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Login Security &amp; Active Sessions
                </h2>
                <button
                  type="button"
                  onClick={logoutAllDevices}
                  className="rounded-full border border-error text-error px-4 py-1.5 font-label text-label-sm hover:bg-error/10"
                >
                  Logout from All Devices
                </button>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Password-free Google OAuth &amp; OTP login with suspicious sign-in protection.
              </p>
              <div className="flex flex-col gap-2">
                {profile.sessions.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 flex items-center justify-between text-body-md"
                  >
                    <div>
                      <span className="font-title text-title-md">{s.device}</span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant block">
                        {s.location} · {s.lastActive}
                      </span>
                    </div>
                    {s.current && (
                      <span className="rounded-full bg-success/15 text-success px-2.5 py-0.5 font-label text-label-sm">
                        Current
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Right 5 Cols: Saved Addresses & PoD Requests */}
          <aside className="lg:col-span-5 flex flex-col gap-6">
            <section className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-headline text-headline-md text-light-on-surface">Saved Addresses</h2>
                <button
                  type="button"
                  onClick={openAddModal}
                  className="rounded-full bg-light-primary text-light-on-primary px-4 py-1.5 font-label text-label-sm"
                >
                  + Add Address
                </button>
              </div>

              {addresses.map((addr) => (
                <article
                  key={addr.id}
                  className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-title text-title-md text-light-on-surface">
                      {addr.label} {addr.isDefault ? '(Default)' : ''}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openEditModal(addr)}
                        className="font-label text-label-sm text-light-primary hover:underline"
                      >
                        Edit
                      </button>
                      {addresses.length > 1 && (
                        <button
                          type="button"
                          onClick={() => deleteAddress(addr.id)}
                          className="font-label text-label-sm text-error hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {addr.street}, {addr.city}, {addr.state} ({addr.stateCode}) - {addr.pincode}
                  </p>
                </article>
              ))}

              {(addingAddress || editingAddress) && (
                <form
                  onSubmit={saveAddressForm}
                  className="rounded-lg bg-light-surface border border-light-primary p-4 flex flex-col gap-3 mt-2"
                >
                  <h3 className="font-title text-title-md text-light-on-surface">
                    {editingAddress ? 'Edit Address' : 'New Delivery Address'}
                  </h3>
                  <input
                    type="text"
                    placeholder="Label (e.g. Home, Studio)"
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    required
                    className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                  />
                  <input
                    type="text"
                    placeholder="Street Address"
                    value={addrStreet}
                    onChange={(e) => setAddrStreet(e.target.value)}
                    required
                    className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                  />
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      placeholder="City"
                      value={addrCity}
                      onChange={(e) => setAddrCity(e.target.value)}
                      className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                    />
                    <input
                      type="text"
                      placeholder="State"
                      value={addrState}
                      onChange={(e) => setAddrState(e.target.value)}
                      className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                    />
                    <input
                      type="text"
                      placeholder="Code (UP/DL)"
                      value={addrStateCode}
                      onChange={(e) => setAddrStateCode(e.target.value)}
                      className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm uppercase"
                    />
                    <input
                      type="text"
                      placeholder="PIN"
                      value={addrPincode}
                      onChange={(e) => setAddrPincode(e.target.value)}
                      className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
                    />
                  </div>
                  <label className="flex items-center gap-2 font-body text-body-md">
                    <input
                      type="checkbox"
                      checked={addrDefault}
                      onChange={(e) => setAddrDefault(e.target.checked)}
                      className="rounded border-light-outline text-light-primary"
                    />
                    <span>Set as default address</span>
                  </label>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="submit"
                      className="rounded-full bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm"
                    >
                      Save Address
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingAddress(false);
                        setEditingAddress(null);
                      }}
                      className="rounded-full border border-light-outline-variant px-4 py-2 font-label text-label-sm"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </section>

            <section className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Custom PoD Requests ({podRequests.length})
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('product-on-demand')}
                  className="font-label text-label-sm text-light-primary hover:underline"
                >
                  Open PoD Desk &rarr;
                </button>
              </div>
              {podRequests.map((req) => (
                <div key={req.id} className="rounded-lg bg-light-surface-container-low p-3 flex justify-between items-center gap-2">
                  <div>
                    <div className="font-title text-title-md">{req.productTitle}</div>
                    <div className="font-mono text-mono-sm text-light-on-surface-variant">{req.id} · {req.status}</div>
                  </div>
                  {req.quotedPrice && (
                    <span className="font-mono text-mono-sm text-light-primary">{formatINR(req.quotedPrice)}</span>
                  )}
                </div>
              ))}
            </section>
          </aside>
        </div>
      </main>
    </StorefrontLayout>
  );
};
