import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Uygulamanın sayfaları başka bir sitenin çerçevesinde (iframe) açılamaz: tıklama tuzağına karşı. İstisnalar müşterinin
  // sitesindeki çerçevede çalışmak için vardır: site sohbet penceresi (/widget/<kimlik>) ve web formu (/f/<kimlik>).
  // Yalnız üretimde uygulanır: editörlerin önizleme panelleri geliştirme sunucusunu çerçeve içinde açar.
  async headers() {
    if (process.env.NODE_ENV !== "production") return [];
    return [
      {
        source: "/:path((?!widget/[A-Za-z0-9_-]+$|f/[A-Za-z0-9_-]+$).*)",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/w/:ws", destination: "/w/:ws/pipelines", permanent: false },
      { source: "/w/:ws/settings", destination: "/w/:ws/settings/workspace", permanent: false },
      // Kanal ayarları Kaynaklar ekranına taşındı.
      { source: "/w/:ws/settings/channels", destination: "/w/:ws/sources", permanent: false },
    ];
  },
};

export default nextConfig;
