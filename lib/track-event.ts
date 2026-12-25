"use client";

import {
  getCookie,
  getFbc,
  getFbq,
  getSavedPhone,
  getVisitorId,
} from "@/lib/meta-pixel-client";

function generateEventId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

type TrackOptions = {
  eventName: string; // "ViewContent" | "AddToCart" | "InitiateCheckout" | "Purchase" | ...
  customData?: Record<string, unknown>; // { value, currency, content_ids, content_type, ... }
};

// Call this from product pages, add-to-cart handlers, checkout, order confirmation, etc.
// It fires the browser pixel AND the server-side CAPI call with the SAME event_id,
// which tells Meta to deduplicate the two into a single event.
export async function trackEvent({ eventName, customData }: TrackOptions) {
  if (process.env.NEXT_PUBLIC_ENVIRONMENT !== "production") {
    return;
  }
  const eventId = generateEventId();

  getFbq()?.("track", eventName, customData, { eventID: eventId });

  const phone = getSavedPhone();

  fetch("/api/capi", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventName,
      eventId,
      customData,
      userData: {
        externalId: getVisitorId(),
        ...(phone ? { phone } : {}),
      },
      fbp: getCookie("_fbp"),
      fbc: getFbc(),
      eventSourceUrl: window.location.href,
    }),
  }).catch((err) => console.error("CAPI dispatch failed", err));

  return eventId;
}
