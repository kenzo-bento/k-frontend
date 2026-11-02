import * as Sentry from "@sentry/react";

// Imported first in main.jsx so errors thrown while the app loads are
// captured too. Without VITE_SENTRY_DSN (e.g. in .env.local) Sentry is off.
Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.MODE,
  integrations: [Sentry.browserTracingIntegration()],
  tracesSampleRate: 0.5,
  // Send trace headers to the backend so browser and API traces link up.
  tracePropagationTargets: [/^https:\/\/k-backend-9o80\.onrender\.com/],
  // Requests carry bearer tokens and the login form sends a password, so
  // nothing identifying or request-level is collected, as on the backend.
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
  },
});
