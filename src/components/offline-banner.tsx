"use client";

import { WifiOff } from "lucide-react";
import { useSyncExternalStore } from "react";

function subscribe(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

export function OfflineBanner() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);

  if (online) return null;

  return (
    <div role="status" className="sticky top-14 z-40 flex items-center justify-center gap-2 bg-[var(--terracotta)] px-4 py-2 text-center text-xs font-medium text-[var(--card)] md:top-0">
      <WifiOff size={14} /> You&apos;re offline. Changes and uploads won&apos;t be saved until you reconnect.
    </div>
  );
}
