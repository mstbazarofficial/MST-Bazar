// app/order-confirmation/[id]/purchase-confirm-tracker.tsx
"use client";
import { getFbq } from "@/lib/meta-pixel-client";
import { useEffect } from "react";

export function PurchaseConfirmTracker({
  orderId,
  eventId,
  value,
  items,
}: {
  orderId: string;
  eventId: string;
  value: number;
  items: { id: string; qty: number }[];
}) {
  useEffect(() => {
    const fbq = getFbq();
    if (!fbq) return;

    // The success page can be refreshed, but a purchase only counts once.
    const trackedKey = `purchase_tracked_${orderId}`;
    if (sessionStorage.getItem(trackedKey)) return;
    sessionStorage.setItem(trackedKey, "1");

    fbq(
      "track",
      "Purchase",
      {
        value,
        currency: "BDT",
        content_ids: items.map((i) => i.id),
        contents: items.map((i) => ({ id: i.id, quantity: i.qty })),
        order_id: orderId,
      },
      { eventID: eventId }, // must match the server-side event_id exactly
    );
  }, [orderId, eventId, value, items]);

  return null;
}
