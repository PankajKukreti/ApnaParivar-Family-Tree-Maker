import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { SharedTreeViewer } from './components/SharedTreeViewer.tsx';
import { CrashRecoveryBanner, ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LaunchSplash } from './components/LaunchSplash.tsx';
import { FestivalOverlay } from './components/FestivalOverlay.tsx';
import { APP_VERSION } from './version.ts';
import './index.css';

// A private view-only link looks like …/?family=<id>; everything else opens the normal app
const shareId = new URLSearchParams(window.location.search).get('family');

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <LaunchSplash />
    {shareId ? <SharedTreeViewer shareId={shareId} /> : <App />}
    <FestivalOverlay />
    <CrashRecoveryBanner appVersion={APP_VERSION} />
  </ErrorBoundary>
);
