import type { Metadata, Viewport } from "next";
import "./globals.css";
import MotionLayer from "@/app/components/motion-layer";

const siteUrl = "https://delivery-waybill-reconciliation.onrender.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Delivery & Waybill Reconciliation",
    template: "%s | Delivery Control",
  },
  applicationName: "Delivery & Waybill Reconciliation",
  description:
    "Verify supplier deliveries against purchase orders and waybills, record physical counts, track shortages and damage, and prepare evidence-backed claims.",
  keywords: [
    "waybill reconciliation",
    "delivery verification",
    "purchase order control",
    "goods received",
    "supplier claims",
    "inventory variance",
    "procurement operations",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "Delivery & Waybill Reconciliation",
    title: "Delivery & Waybill Reconciliation",
    description:
      "Verify every delivery. Match purchase orders, supplier waybills and physical receipts before payment.",
    images: [
      {
        url: "/waybill-preview.svg",
        width: 1200,
        height: 630,
        alt: "Delivery and Waybill Reconciliation workspace preview",
        type: "image/svg+xml",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Delivery & Waybill Reconciliation",
    description:
      "Verify supplier deliveries, record variances and prepare evidence-backed claims.",
    images: ["/waybill-preview.svg"],
  },
  robots: { index: true, follow: true },
  icons: {
    icon: [{ url: "/waybill-mark.svg", type: "image/svg+xml" }],
    shortcut: ["/waybill-mark.svg"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F6F4EC",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700&family=Courier+Prime:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}<MotionLayer /></body>
    </html>
  );
}
