import type { Metadata } from "next";
import "@nigerian-design-system/styles";
import "./globals.css";

export const metadata: Metadata = {
  title: "Waybill Reconciliation | Delivery Control",
  description: "Match purchase orders, supplier waybills and physical receipts.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}