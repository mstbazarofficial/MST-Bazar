"use client";

// Browser-side Meta Pixel helpers: one place that loads the pixel, and the
// identifiers (visitor id, fbc, phone) that raise Event Match Quality.

import { VISITOR_ID_COOKIE } from "@/constants/meta-pixel";

const PIXEL_ID = process.env.NEXT_PUBLIC_FB_PIXEL_ID;

const SAVED_PHONE_KEY = "mst_ph";
const ONE_DAY_SECONDS = 24 * 60 * 60;

export function getCookie(name: string) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

function setCookie(name: string, value: string, days: number) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${
    days * ONE_DAY_SECONDS
  }; Path=/; SameSite=Lax${secure}`;
}

function randomId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Anonymous id kept for a year, sent to Meta as external_id on every event. */
export function getVisitorId() {
  let id = getCookie(VISITOR_ID_COOKIE);
  if (!id) {
    id = randomId();
  }
  // Refresh the expiry on every visit.
  setCookie(VISITOR_ID_COOKIE, id, 365);
  return id;
}

/**
 * The ad-click id. The pixel only writes _fbc after its script has loaded, so
 * an event fired earlier would miss it: build it from ?fbclid= ourselves.
 */
export function getFbc() {
  const fbclid = new URLSearchParams(location.search).get("fbclid");
  const existing = getCookie("_fbc");

  if (fbclid && !existing?.endsWith(`.${fbclid}`)) {
    const fbc = `fb.1.${Date.now()}.${fbclid}`;
    setCookie("_fbc", fbc, 90);
    return fbc;
  }

  return existing;
}

/** Remembered after an order so a returning customer's events can be matched. */
export function getSavedPhone() {
  try {
    return localStorage.getItem(SAVED_PHONE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Meta wants digits with the country code: 01XXXXXXXXX becomes 8801XXXXXXXXX. */
function toMetaPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return /^01\d{9}$/.test(digits) ? `88${digits}` : digits;
}

function getAdvancedMatching() {
  const phone = getSavedPhone();
  return {
    external_id: getVisitorId(),
    ...(phone ? { ph: toMetaPhone(phone) } : {}),
  };
}

let initialized = false;

/**
 * Returns fbq, loading the pixel on first use. Safe to call before the
 * pixel's script has downloaded: calls are queued until it arrives.
 */
export function getFbq() {
  if (
    typeof window === "undefined" ||
    !PIXEL_ID ||
    process.env.NEXT_PUBLIC_ENVIRONMENT !== "production"
  ) {
    return undefined;
  }

  if (!initialized) {
    initialized = true;

    if (!window.fbq) {
      // Meta's standard loader stub.
      const queue: unknown[][] = [];
      const fbq = Object.assign(
        (...args: unknown[]) => {
          if (fbq.callMethod) {
            fbq.callMethod(...args);
          } else {
            queue.push(args);
          }
        },
        {
          callMethod: undefined as ((...args: unknown[]) => void) | undefined,
          queue,
          loaded: true,
          version: "2.0",
          push: undefined as unknown,
        },
      );
      fbq.push = fbq;
      window.fbq = fbq;
      (window as unknown as { _fbq?: unknown })._fbq ??= fbq;

      const script = document.createElement("script");
      script.async = true;
      script.src = "https://connect.facebook.net/en_US/fbevents.js";
      document.head.appendChild(script);
    }

    window.fbq("init", PIXEL_ID, getAdvancedMatching());
  }

  return window.fbq;
}

/** Call after checkout: stores the phone and hands it to the pixel at once. */
export function rememberCustomerPhone(phone: string) {
  try {
    localStorage.setItem(SAVED_PHONE_KEY, phone);
  } catch {
    // Storage blocked: the server-side event still carries the phone.
  }

  if (initialized && PIXEL_ID) {
    // Re-running init with new user data updates the pixel's matching keys.
    window.fbq?.("init", PIXEL_ID, getAdvancedMatching());
  }
}
