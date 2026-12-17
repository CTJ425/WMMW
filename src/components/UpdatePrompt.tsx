import React, { useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

// A home-screen PWA resuming from the background sends no navigation request, so the
// update check runs on every return to the foreground (docs/designs/p1-shell.md D6).
export const UpdatePrompt: React.FC = () => {
  const [dismissed, setDismissed] = useState(false);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      // Registered once per page load, so the listener lives as long as the page.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return;
        if (registration.waiting) {
          setDismissed(false);
        } else {
          registration.update().catch(() => {
            // Offline or server unreachable: try again on the next return.
          });
        }
      });
    },
  });

  if (!needRefresh || dismissed) return null;

  return (
    <div className="toast" role="status">
      <span className="sw" aria-hidden="true" />
      <span className="toast-text">有新版本</span>
      <button type="button" onClick={() => void updateServiceWorker(true)}>
        更新
      </button>
      <button type="button" onClick={() => setDismissed(true)}>
        稍後
      </button>
    </div>
  );
};
