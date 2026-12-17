import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/products", "/products/"],
        disallow: [
          "/login",
          "/orders",
          "/orders/",
          "/profile",
          "/addresses",
          "/cart",
          "/checkout",
          "/order-success",
          "/api/",
        ],
      },
    ],
    sitemap: "https://aminperfumes.in/sitemap.xml",
    host: "https://aminperfumes.in",
  };
}

