# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: warehouse **storekeepers** receiving supplier deliveries on their phones, on their feet, often one-handed, in a warehouse or at a loading bay. They capture waybill numbers, physical counts, condition, evidence photos and signatures.
Secondary: **procurement officers** (desk) who raise purchase orders, follow supplier performance and chase claims, and **administrators** who manage the team and workspace.

## Product Purpose

A multi-user receiving and reconciliation workspace that matches purchase orders, supplier waybills and physical goods received. It exists so a company can verify every delivery before paying for it: record what was ordered, what the waybill claims, and what physically arrived, then surface the variance, the money at risk, and the supplier claim. Success means storekeepers can finish a delivery capture quickly on mobile, and discrepancies are caught and resolved before payment.

## Positioning

Deterministic, organisation-scoped reconciliation with evidence attached to every delivery (waybill photos, item photos, touch signatures), computed server-side (waybill vs PO, physical vs waybill, shortage value against PO unit price, tolerance-based exception rules). AI is advisory only (a reconciliation copilot that explains discrepancies, never mutates quantities, statuses or claims).

## Operating Context

Warehouse receiving against purchase orders; supplier deliveries with waybills; item-level conditions (intact/damaged/expired) and expiry dates; driver and storekeeper sign-off; exception review and closure with a documented reason; supplier claims with status tracking (open, submitted, accepted, rejected, recovered); CSV export and per-delivery PDF reports. Currency is Nigerian Naira (NGN), locale en-NG. Deployed on Render with PostgreSQL. OCR of waybill photos is available online, with manual entry always possible.

## Capabilities and Constraints

Next.js 15 + React 19 + TypeScript + Prisma 6 + PostgreSQL. Roles: ADMIN, PROCUREMENT, STOREKEEPER. Existing features: auth (login/signup/logout, rate limiting), supplier directory with per-supplier variance tolerance, purchase orders with line items, delivery capture with waybill/photo/signatures, item catalogue, exceptions register with close action, claims, reports, team management, profile settings, AI copilot tab.
Constraints: max 5 MB evidence images; mobile camera capture via `capture="environment"`; 12+ character passwords. The current UI uses `@nigerian-design-system/*` (NDS); the user has explicitly approved replacing NDS entirely in this redesign.

## Brand Commitments

Product names in use: "Delivery & Waybill Reconciliation" (official) and "Waybill Delivery Control" (in-app brand). Existing logo assets: `/waybill-mark.svg`, `/waybill-preview.svg`. Tone: operational, precise, trustworthy; money and evidence are serious matters.
Visual direction is intentionally open: the incumbent look is only evidence, not a constraint.
Standing direction preference (user, 2026-12-16): a clean, readable, conventional operations UI with Vercel-level craft; a themed world (the earlier stock-book ledger) was explicitly rejected.

## Evidence on Hand

Real app code and routes in this repo; `docs/nds-content-inventory.md` (preservation checklist of every screen, field and action); Prisma schema and seed; unit and integration tests. No production data, testimonials or marketing copy exist in the repo; do not invent them.

## Product Principles

1. The storekeeper's capture is the critical path: fast, thumb-friendly, forgiving on a phone, with evidence attached where it is collected.
2. Reconcile before paying: variance, shortage value and exceptions must be impossible to miss.
3. Deterministic numbers, advisory AI: the copilot explains, it never changes quantities, statuses or claims.
4. Every exception has an owner and a documented resolution.
5. Trust through evidence: photos and signatures travel with the delivery record.

## Accessibility & Inclusion

No formal standard was specified. The incumbent code already targets keyboard focus visibility and touch-sized controls (44 px inputs, 40 px buttons). Treat one-handed mobile use, glare, and low-end Android devices as real constraints.
