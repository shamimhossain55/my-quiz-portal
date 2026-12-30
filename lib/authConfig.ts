/**
 * Temporary authentication toggle.
 *
 * - `false`: Login & registration are temporarily disabled so anyone can
 *   publicly browse all pages and content without signing in.
 * - `true`: Normal Firebase Auth login, registration, and route protection
 *   are fully active.
 */
export const AUTH_ENABLED = false;

export const GUEST_USER_PROFILE = {
  uid: "guest",
  name: "অতিথি শিক্ষার্থী",
  email: "public-preview@guest",
  total_score: 0,
  isAdmin: true,
};
