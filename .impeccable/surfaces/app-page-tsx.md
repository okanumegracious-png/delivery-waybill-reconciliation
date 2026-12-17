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
The four-column line table (ordered / waybill / physical) with tabular figures that align for instant comparison, status pills that carry the only colour, and the summary strip of open exceptions, recovered value, suppliers and open deliveries.

## Constraints
- Data model (Prisma), API routes and the Render/PostgreSQL deployment stay unchanged.
- Every existing feature and field survives the redesign (docs/nds-content-inventory.md is the preservation checklist).
- Mobile-first for capture; desktop tables stay dense.
- `@nigerian-design-system/*` is replaced; all controls remain standard web controls.

## Direction contract

**THESIS:** A quiet, precise operations workspace: neutral surfaces, black ink, and state colour only where money or exceptions are at stake - refusing both the themed-dashboard look and the generic template.

**OWN-WORLD:** White and `#FAFAFA` surfaces, `#EAEAEA` hairlines, near-black `#171717` text, system UI type with tabular figures, 6-10px control radii, status pills (claim red, review amber, closed green) carrying the only saturated colour; signature move: the aligned figure columns plus the status-pill vocabulary that makes a delivery's state readable in one row.

**STORY:** A storekeeper opens the workspace on their phone, records a delivery line by line with photos and signatures, sees the shortage immediately, and leaves knowing the exception is logged; procurement opens the same records on desktop as dense tables and follows the claim.

**FIRST VIEWPORT:** Phone, 390 wide: compact top bar with the workspace name, "Delivery overview" title, four summary figures (open exceptions, recovered value, active suppliers, open deliveries) as bordered cells, the recent-deliveries table with status pills, and the bottom tab bar (Home / Deliveries / Exceptions / Claims / More).

**FORM:** seed: none (pinned) - "clean and readable", the user's words, taking the standing exit; craft bar: Vercel.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## Open decisions
- Icon set: icons8 MCP is connected; the app currently ships lucide-react.
- Desktop: how far tables expand within the 1240px content width.
