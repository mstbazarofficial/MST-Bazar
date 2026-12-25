"use client";

import { getFbc, getFbq } from "@/lib/meta-pixel-client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";

const PIXEL_ID = process.env.NEXT_PUBLIC_FB_PIXEL_ID;

// Mount ONCE in the main layout. Loads the pixel (with advanced matching, see
// lib/meta-pixel-client.ts) and fires PageView on the first load and on every
// client-side route change, which Next.js Link navigation would otherwise miss.
export default function MetaPixel() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    getFbc(); // store ?fbclid= as _fbc before anything else reads it
    getFbq()?.("track", "PageView");
  }, [pathname, searchParams]);

  if (!PIXEL_ID) return null;

  return (
    <noscript>
      <img
        height="1"
        width="1"
        style={{ display: "none" }}
        src={`https://www.facebook.com/tr?id=${PIXEL_ID}&ev=PageView&noscript=1`}
        alt=""
      />
    </noscript>
  );
}
