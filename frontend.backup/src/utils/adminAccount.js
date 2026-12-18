// The admin "Account Settings" form: one form that changes the login email, the password,
// or both. The server checks everything again.

export const MIN_PASSWORD_LENGTH = 8;

// Same rule as the server: what the login page's email box accepts, plus a dot in the domain.
const EMAIL_PATTERN =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const MAX_EMAIL_LENGTH = 191;

/**
 * What the form asks to change; "" means keep. The current address typed (or filled in by
 * the browser) as the new one is not a change.
 */
export const loginChanges = ({ newEmail, newPassword }, signedInEmail) => {
  const email = newEmail.trim();
  return { newEmail: email === signedInEmail ? "" : email, newPassword };
};

const emailProblem = ({ newEmail, confirmEmail }, signedInEmail) => {
  const email = newEmail.trim();
  const confirmation = confirmEmail.trim();
  if (!confirmation && (!email || email === signedInEmail)) return ""; // keeping it
  if (!email || !confirmation) return "Type the new email in both email boxes.";
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) return "Please enter a valid email address.";
  if (email.toLowerCase() !== confirmation.toLowerCase()) return "The two email addresses do not match.";
  return "";
};

const passwordProblem = ({ currentPassword, newPassword, confirmPassword }) => {
  if (!newPassword && !confirmPassword) return ""; // keeping it
  if (!newPassword || !confirmPassword) return "Type the new password in both password boxes.";
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    return `The new password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }
  // The login page refuses a password made only of spaces.
  if (!newPassword.trim()) return "The new password cannot be only spaces.";
  if (newPassword !== confirmPassword) return "The new password and its confirmation do not match.";
  if (newPassword === currentPassword) return "The new password must be different from the current one.";
  return "";
};

/** A message saying what is wrong with the form, or "" when it can be sent. */
export const validateLoginChange = (form, signedInEmail) => {
  const problem = emailProblem(form, signedInEmail) || passwordProblem(form);
  if (problem) return problem;

  const changes = loginChanges(form, signedInEmail);
  if (!changes.newEmail && !changes.newPassword) {
    return form.newEmail.trim()
      ? "That is already your email. Enter a different email, a new password, or both."
      : "Enter a new email, a new password, or both.";
  }
  if (!form.currentPassword) return "Enter your current password to save the change.";
  return "";
};
