import { useState } from 'react';

/**
 * Runs an Act's action on click; while the promise it returns is pending, `waiting` holds, so the button can hold
 * itself and a second click cannot send the action twice. An action that returns no promise is done at once.
 */
export function usePendingClick(onClick: () => unknown) {
  const [waiting, setWaiting] = useState(false);
  const run = () => {
    const result = onClick();
    if (!(result instanceof Promise)) return;
    setWaiting(true);
    result.finally(() => setWaiting(false)).catch(() => {});
  };
  return { waiting, run };
}
