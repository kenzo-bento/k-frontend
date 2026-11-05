import './instrument.js'
import * as Sentry from '@sentry/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ui/ErrorBoundary.jsx'
import { setUpViewport } from './lib/viewport.js'
import { listenForReminders } from './lib/notifications.js'

setUpViewport()
// Before the first render, so a tap on a reminder that launched the app is
// handled. A reminder arriving while K. is open becomes a toast (App.jsx).
listenForReminders((reminder) => window.dispatchEvent(new CustomEvent('k:reminder', { detail: reminder })))

createRoot(document.getElementById('root'), {
  // Report render errors React catches or recovers from, not just crashes.
  onUncaughtError: Sentry.reactErrorHandler(),
  onCaughtError: Sentry.reactErrorHandler(),
  onRecoverableError: Sentry.reactErrorHandler(),
}).render(
  <StrictMode>
    <ErrorBoundary fullPage>
      <App />
    </ErrorBoundary>
    <Analytics />
  </StrictMode>,
)
