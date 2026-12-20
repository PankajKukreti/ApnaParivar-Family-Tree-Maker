import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { SharedTreeViewer } from './components/SharedTreeViewer.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// A private view-only link looks like …/?family=<id>; everything else opens the normal app
const shareId = new URLSearchParams(window.location.search).get('family');

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    {shareId ? <SharedTreeViewer shareId={shareId} /> : <App />}
  </ErrorBoundary>
);
