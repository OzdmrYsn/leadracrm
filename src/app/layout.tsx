import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Providers } from "@/components/app/providers";
import { tr } from "@/i18n/tr";
import "./globals.css";

// Tek yazı ailesi: arayüz, başlık ve tanıtım sayfası. Plus Jakarta Sans geometrik, yumuşak hatlı ve açık lisanslı;
// rakamları tabular-nums ile eşit genişlikte dizilir. Türkçe harfler (İ, ı, ş, ğ) için latin-ext gerekli.
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: tr.app.name,
  description: tr.app.tagline,
  // Telefona kurulunca ana ekranda görünen ad; durum çubuğu uygulamanın açık zeminiyle aynı.
  appleWebApp: { capable: true, title: tr.app.name, statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#FFFFFF" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
