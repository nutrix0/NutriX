'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

/**
 * While a payment waits for Razorpay's confirmation, re-renders the page every few seconds (the
 * server reads the entitlement again). Stops after a while and says so.
 */
export function PendingRefresh({
  stillPending,
  everyMs = 3000,
  tries = 10,
}: {
  stillPending: string;
  everyMs?: number;
  tries?: number;
}) {
  const router = useRouter();
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (count >= tries) return;
    const t = setTimeout(() => {
      router.refresh();
      setCount((c) => c + 1);
    }, everyMs);
    return () => clearTimeout(t);
  }, [count, tries, everyMs, router]);
  return count >= tries ? (
    <p className="muted" role="status">
      {stillPending}
    </p>
  ) : null;
}
