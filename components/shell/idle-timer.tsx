'use client';

import { useEffect, useRef, useState } from 'react';
import { Modal } from '@/components/ui';
import { api } from '@/lib/api';
import { useLogout } from '@/lib/auth';

const EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'] as const;
const WARN_BEFORE_MS = 60_000;

/**
 * Logs the user out after a period of inactivity: 15 minutes for staff, 30 for patients (NFR-1.4).
 * Warns one minute before.
 */
export function IdleTimer({ timeoutMinutes }: { timeoutMinutes: number }) {
  const logout = useLogout();
  const lastActive = useRef(Date.now());
  const [warning, setWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);

  useEffect(() => {
    const mark = () => {
      lastActive.current = Date.now();
    };
    EVENTS.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    const timer = window.setInterval(() => {
      const idle = Date.now() - lastActive.current;
      const limit = timeoutMinutes * 60_000;
      if (idle >= limit) {
        window.clearInterval(timer);
        void logout('idle');
      } else if (idle >= limit - WARN_BEFORE_MS) {
        setWarning(true);
        setSecondsLeft(Math.ceil((limit - idle) / 1000));
      } else {
        setWarning(false);
      }
    }, 1000);
    return () => {
      EVENTS.forEach((e) => window.removeEventListener(e, mark));
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeoutMinutes]);

  const stay = async () => {
    lastActive.current = Date.now();
    setWarning(false);
    await api.get('/auth/me').catch(() => undefined); // counts as activity on the server
  };

  return (
    <Modal open={warning} onClose={stay} title="Are you still there?">
      <p className="text-sm text-muted">
        For your privacy, you will be logged out in <strong className="text-brand-800">{secondsLeft} seconds</strong> because of
        inactivity.
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn-outline" onClick={() => void logout()}>
          Log out now
        </button>
        <button className="btn-primary" onClick={stay}>
          Stay logged in
        </button>
      </div>
    </Modal>
  );
}
