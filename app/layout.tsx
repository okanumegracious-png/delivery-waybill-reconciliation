import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Waybill Tracker | Delivery Operations", description: "Reconcile purchase orders, supplier waybills and physical receipts in one delivery operations workspace." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}