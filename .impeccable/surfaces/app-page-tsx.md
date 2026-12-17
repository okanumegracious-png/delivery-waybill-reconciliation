---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: []
---

# Surface brief: app/page.tsx

## Scope
The whole workspace UI: app shell, login, navigation, every tab (Overview, Deliveries, Exceptions, Purchase orders, Suppliers, Items, AI Copilot, Claims, Reports, Team, Profile) and both modals (create PO, record delivery), plus the delivery report page. Primary surface for the thesis: the mobile delivery capture. Desktop keeps its data density.

## Mode
operate

## Audience
Warehouse storekeepers on phones (primary), procurement officers and administrators on desktop.

## Job
Capture a delivery fast (waybill number, per-line ordered/waybill/physical counts, condition, photos, signatures), see variance and shortage value immediately, review exceptions, and track supplier claims.

## Proof
The four-column line table (line / ordered / waybill / physical) with live variance circled in the margin, the double-rule shortage total, the stamped received docket, and the margin rule tracking the live row.

## Constraints
- Data model (Prisma), API routes and the Render/PostgreSQL deployment stay unchanged.
- Every existing feature and field survives the redesign (docs/nds-content-inventory.md is the preservation checklist).
- Mobile-first for capture; desktop tables stay dense.
- `@nigerian-design-system/*` is replaced; all controls remain standard web controls.

## Direction contract

**THESIS:** The storekeeper's phone is a ruled stock book: every delivery is a line entered in ink, checked in the margin, stamped when received - refusing the dashboard-of-cards default.

**OWN-WORLD:** Warm paper ground `#F7F5EE`, ink blue `#1F3A93` for recorded figures, margin red `#B4322B` for what the book flags, night `#0F1B33` for headings; ruled-line rhythm carries density; Archivo for labels and Courier Prime for figures and amounts; signature move: the red margin rule that tracks the live row.

**STORY:** A storekeeper opens the book on today's delivery, reads ordered vs waybill vs physical per line, enters counts, sees the shortage circled in the margin, signs and stamps the docket - and the exception is already a ledger entry with a claim reference.

**FIRST VIEWPORT:** Phone, 390 wide: "Goods received" heading with a rotated "BAY 2 RECEIVING" stamp; waybill/PO/supplier meta on ruled lines; a four-column line table (LINE / ORD / WB / PHY) in tabular figures with one row flagged red and circled; "−4 cartons · shortage ₦38,000" note; a double-ruled SHORTAGE VALUE total; a RECEIVED · SIGNED stamp; ledger tabs (RECEIVE / REGISTER / CLAIMS) with the active one underlined red.

**FORM:** Chosen card: the roll's assignment (Stock-book ledger), position 7 of my grounded list; seed:9e602aea4275632d.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## Open decisions
- Icon set: draw from icons8 once its MCP auth is approved; fall back to authored SVG in the ledger stroke.
- Desktop: how the ledger columns expand (sidebar as index tabs).
