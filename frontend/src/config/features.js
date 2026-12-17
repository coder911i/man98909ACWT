/**
 * Feature flags.
 *
 * A flag exists here when a feature is built but not part of the agreed scope.
 * Default is OFF, so a feature only appears when someone deliberately turns it
 * on through the environment. Anything reading a flag must also work when it is
 * off, not merely be hidden.
 */

const readFlag = (value) => String(value || "").trim().toLowerCase() === "true";

/**
 * The Rudraksha Calculator is not in the PRD and has no specified formula, so
 * its numbers cannot be defended. It is kept behind a flag rather than deleted:
 * if the business later supplies the formula, turning it on is one env change.
 */
export const ENABLE_RUDRAKSHA_CALCULATOR = readFlag(
  process.env.REACT_APP_ENABLE_RUDRAKSHA_CALCULATOR
);

export default { ENABLE_RUDRAKSHA_CALCULATOR };
