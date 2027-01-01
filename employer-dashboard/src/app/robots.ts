import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/publicApi";

/** Search engines read the public pages only. `/job$` leaves out `/jobs` of the dashboard. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  return {
    rules: {
      userAgent: "*",
      allow: ["/job$", "/job?", "/job/", "/company/", "/help$", "/delete-account$", "/_next/"],
      disallow: "/",
    },
    sitemap: `${await siteOrigin()}/sitemap.xml`,
  };
}
