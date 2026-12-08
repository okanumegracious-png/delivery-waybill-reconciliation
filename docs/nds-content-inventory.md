# NDS redesign content inventory

Source: existing production application and the repository's current `app/page.tsx`, `app/layout.tsx`, and `app/globals.css`. This inventory is a preservation checklist, not replacement copy.

## Global shell
- Product identity: Waybill / Delivery Control.
- Utility header: Operations breadcrumb, current workspace section, signed-in user, sign-out.
- Workspace navigation: Overview, Deliveries, Exceptions, Purchase orders, Suppliers, Items, Claims, Reports, Team.
- Reporting action: Export records.
- Responsive mobile navigation: open/close menu, backdrop, all workspace links, export records, sign out.

## Login
- Heading: Sign in.
- Supporting text: Reconcile every delivery before payment.
- Fields: Email address, Password.
- Submit action: Sign in.
- Existing validation/error feedback remains.

## Overview
- Page title and description: Delivery overview; Track what was ordered, what arrived, and what needs attention.
- KPI cards: Open exceptions, Recovered value, Active suppliers, Open deliveries, including their supporting descriptions and navigation actions.
- Recent deliveries table.
- Supplier performance table: Supplier, Deliveries, Exception rate, Contact.
- Empty state: Add suppliers to start tracking performance.

## Deliveries
- Delivery register and export action.
- Delivery table columns: Waybill/date, Supplier, PO, Ordered, Waybill, Physical, Shortage value, Status.

## Exceptions
- Exception register and flagged count.
- Delivery table with close action.
- Exception closure requires a documented resolution reason.

## Purchase orders
- Purchase order list and create action.
- Table: PO number, Supplier, Date, Lines, Order value.
- Create purchase order fields: PO number, Supplier.
- Purchase order line fields: Item description, Quantity ordered, Unit of measure, Unit price (NGN).
- Add line, Cancel, Save purchase order actions.

## Suppliers
- Supplier directory and add supplier action.
- Fields: Supplier name, Contact person, Email, Phone, Variance tolerance (%).
- Table: Supplier, Contact, Email, Tolerance.
- Empty state and save supplier action.

## Items
- Item catalogue.
- Table: Item, Category, Base unit, High value.
- Empty state explaining that items are added when purchase orders are created.

## Claims
- Supplier claims count and table.
- Columns: Waybill, Supplier, Claim value, Created, Status.
- Claim status options: Open, Submitted, Accepted, Rejected, Recovered.
- Empty state explaining automatic claim creation for positive shortage value.

## Reports
- Delivery reports count and table.
- Columns: Waybill, Supplier, PO, Date, Status, Report.
- Open PDF report action and empty state.

## Team
- Workspace team and add team member action.
- Fields: Full name, Email, Temporary password, Role.
- Role options: Storekeeper, Procurement officer, Administrator.
- Team table: Name, Email, Role, Status.
- Empty state, create account action.

## Delivery capture
- Heading: Record physical delivery.
- Suggested OCR lines, review-before-accepting guidance, editable item description, quantity, unit, unit price, read confidence, accept/reject actions.
- Delivery fields: Delivery date, Supplier waybill number, Waybill photo (required, max 5 MB), Supplier, Purchase order, Driver name, Storekeeper name, Driver signature, Storekeeper signature.
- Per-item fields: Waybill quantity, Physical count, Condition (Intact, Damaged, Expired), Expiry date (if applicable), Receiving evidence photo (max 5 MB).
- Calculated ordered quantity, physical-vs-waybill variance, shortage value.
- Notes.
- Existing guidance about OCR/manual entry, signatures, evidence photos and confirming counts/condition.
- Cancel and Save delivery actions.

## Reports and records
- Delivery PDF report remains a separate authenticated route at `/reports/delivery/[id]`.
- Existing CSV export remains available.
- No procurement records, formulas, statuses, form fields, or workflows are intentionally removed by this redesign.

## Content-to-component mapping

| Existing content or interaction | NDS component or pattern |
| --- | --- |
| Sign-in submit action | `Button` with the primary variant |
| Sign-in error feedback | `Alert` with error status |
| Workspace identity and navigation | Existing semantic header and workspace navigation retained because navigation is stateful within the dashboard |
| Sign-out and export actions | NDS-token styled action controls; retained as actions rather than links |
| KPI cards and operational panels | NDS token-based surface and spacing patterns |
| Delivery, PO, supplier, claims, item and team tables | Native data tables retained for their domain-specific columns; horizontally scrollable on small screens |
| Delivery and purchase-order forms | Existing controlled form fields retained to preserve validation, upload, signature and save behaviour |
| Sign-in and workspace page footer | NDS `Footer` component |
| Modal forms | Existing workflow modal pattern, restyled with NDS surface, spacing and radius tokens |

Custom dashboard composition remains necessary for the stateful workspace navigation, procurement-specific data tables, OCR review controls, evidence capture and signature pad. These are composed using NDS tokens rather than by overriding `nds-*` component classes.
