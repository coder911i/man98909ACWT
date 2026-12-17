import React, { useEffect, useRef, useState } from "react";
import * as authApi from "../../api/authApi";
import { useAuth } from "../../context/AuthContext";
import { MIN_PASSWORD_LENGTH, loginChanges, validateLoginChange } from "../../utils/adminAccount";
import "./AdminConsultations.css"; // shared ac-* admin form styles
import "./ProductImagesManager.css"; // pim-notice message styles
import "./AdminAccountSettings.css";
import Loader from "../../components/Loader/Loader";

export const SIGN_OUT_DELAY_MS = 4000;

const EMPTY_FORM = { currentPassword: "", newEmail: "", confirmEmail: "", newPassword: "", confirmPassword: "" };
const UNREACHABLE = "Could not reach the server. Check your connection and try again.";

const successMessage = ({ newEmail, newPassword }) => {
  if (!newEmail) return "Your password has been changed.";
  return newPassword
    ? `Your login email is now ${newEmail}, and your password has been changed.`
    : `Your login email is now ${newEmail}.`;
};

function Field({ label, value, onChange, ...input }) {
  return (
    <label>
      {label}
      <input className="ac-input" value={value} onChange={(e) => onChange(e.target.value)} {...input} />
    </label>
  );
}

// Admin -> Account Settings: change the email, the password, or both, used on the admin
// login page. A change ends the saved sessions, so the admin is then sent to log in again.
export default function AdminAccountSettings({ token, onSignedOut }) {
  const auth = useAuth();
  // status: loading | ready | error | expired
  const [account, setAccount] = useState({ status: "loading", email: "", message: "" });
  const [attempt, setAttempt] = useState(0);
  const [form, setForm] = useState(EMPTY_FORM);
  const [problem, setProblem] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState("");
  const savingRef = useRef(false);
  const signedOutRef = useRef(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      let next;
      try {
        const result = await authApi.getMe(token);
        const email = result.data?.data?.user?.email;
        if (result.ok && email) next = { status: "ready", email, message: "" };
        else if (result.status === 401) next = { status: "expired", email: "", message: "" };
        else next = { status: "error", email: "", message: result.data?.message || "Could not load your account." };
      } catch {
        next = { status: "error", email: "", message: UNREACHABLE };
      }
      if (active) setAccount(next);
    };
    load();
    return () => {
      active = false;
    };
  }, [token, attempt]);

  const signOut = async () => {
    if (signedOutRef.current) return;
    signedOutRef.current = true;
    // Also ends the storefront's session in this tab, if there is one.
    try {
      await auth?.logout?.();
    } finally {
      onSignedOut();
    }
  };

  const save = async (event) => {
    event.preventDefault();
    if (savingRef.current) return;
    const invalid = validateLoginChange(form, account.email);
    setProblem(invalid);
    if (invalid) return;

    const changes = loginChanges(form, account.email);
    savingRef.current = true;
    setSaving(true);
    try {
      const result = await authApi.changeLogin(form.currentPassword, changes, token);
      if (result.ok && result.data?.success) {
        setForm(EMPTY_FORM);
        setDone(successMessage(changes));
        // Deliberately not cancelled if the admin opens another tab: the change is made,
        // so this session has to end either way.
        setTimeout(signOut, SIGN_OUT_DELAY_MS);
      } else if (result.status === 401) {
        // The admin token is no longer accepted. (A wrong current password answers 400.)
        setAccount((a) => ({ ...a, status: "expired" }));
      } else {
        setProblem(result.data?.message || "Could not save the change.");
      }
    } catch {
      setProblem(UNREACHABLE);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const setField = (name) => (value) => setForm((f) => ({ ...f, [name]: value }));

  if (done) {
    return (
      <div className="panel-tab acct">
        <div className="acct-card">
          <div className="pim-notice pim-notice-success" role="status">
            {done} Please log in again - taking you to the login page...
          </div>
          <div className="ac-actions">
            <button type="button" className="ac-btn ac-btn-primary" onClick={signOut}>
              Log in now
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (account.status === "expired") {
    return (
      <div className="panel-tab acct">
        <div className="acct-card">
          <div className="pim-notice pim-notice-warning" role="alert">
            Your admin session has expired, so nothing was changed. Log in again, then come back to Account Settings.
          </div>
          <div className="ac-actions">
            <button type="button" className="ac-btn ac-btn-primary" onClick={signOut}>
              Log in again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (account.status === "loading") return <Loader label="Loading your account..." />;

  if (account.status === "error") {
    return (
      <div className="panel-tab acct">
        <div className="acct-card">
          <div className="pim-notice pim-notice-error" role="alert">
            {account.message}
          </div>
          <div className="ac-actions">
            <button
              type="button"
              className="ac-btn"
              onClick={() => {
                setAccount({ status: "loading", email: "", message: "" });
                setAttempt((n) => n + 1);
              }}
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="panel-tab acct">
      <p className="acct-current">
        You sign in as <strong>{account.email}</strong>
      </p>

      <form className="ac-form acct-card" onSubmit={save} aria-labelledby="acct-title" noValidate>
        <h3 id="acct-title">Change email and password</h3>
        <p className="user-email">
          Change your email, your password, or both. Leave the boxes empty for the one you want to keep.
        </p>

        {/* Tells the browser's password manager which account this is, so it fills the
            current password here and does not put your email into "New email". */}
        <input type="text" name="username" autoComplete="username" value={account.email} readOnly style={{ display: "none" }} />
        <Field label="Current password (needed for any change)" type="password" autoComplete="current-password" name="currentPassword" value={form.currentPassword} onChange={setField("currentPassword")} />

        <h4 className="acct-section">New email</h4>
        <p className="user-email">
          The address you type on the admin login page. It does not change where order and enquiry emails are sent. Check
          the spelling: you will need this exact address to get back in.
        </p>
        <Field label="New email" type="email" autoComplete="off" name="newEmail" value={form.newEmail} onChange={setField("newEmail")} />
        <Field label="Confirm new email" type="email" autoComplete="off" name="confirmEmail" value={form.confirmEmail} onChange={setField("confirmEmail")} />

        <h4 className="acct-section">New password</h4>
        <p className="user-email">At least {MIN_PASSWORD_LENGTH} characters.</p>
        <Field label="Password" type="password" autoComplete="new-password" name="newPassword" value={form.newPassword} onChange={setField("newPassword")} />
        <Field label="Confirm password" type="password" autoComplete="new-password" name="confirmPassword" value={form.confirmPassword} onChange={setField("confirmPassword")} />

        {problem && (
          <div className="pim-notice pim-notice-error" role="alert">
            {problem}
          </div>
        )}
        <div className="ac-actions">
          <button type="submit" className="ac-btn ac-btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
