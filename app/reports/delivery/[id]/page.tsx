import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import PrintButton from "./print-button";

const money = (value: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 2 }).format(value || 0);
const quantity = (value: number) => new Intl.NumberFormat("en-NG", { maximumFractionDigits: 3 }).format(value || 0);

export default async function DeliveryReport({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) redirect("/");
  const { id } = await params;
  const delivery = await db.delivery.findFirst({
    where: { id, organizationId: session.organizationId },
    include: {
      organization: true,
      supplier: true,
      po: { include: { lines: { include: { item: true } } } },
      lines: { include: { item: true } },
      claims: true,
    },
  });
  if (!delivery) notFound();

  const orderedValue = delivery.lines.reduce((sum, line) => {
    const poLine = delivery.po.lines.find((entry) => entry.id === line.poLineId);
    return sum + line.qtyOrdered * (poLine?.unitPrice || 0);
  }, 0);
  const shortageValue = delivery.lines.reduce((sum, line) => sum + Math.max(0, line.varianceValue), 0);
  const date = new Intl.DateTimeFormat("en-NG", { dateStyle: "long" }).format(delivery.date);

  return (
    <main className="report-page">
      <style>{`
        *{box-sizing:border-box}body{margin:0;background:#eef1ee;color:#17211d;font-family:Arial,sans-serif;font-size:13px}
        .report-page{max-width:960px;margin:28px auto;background:#fff;padding:42px 48px;box-shadow:0 8px 32px #17211d12}
        .report-actions{display:flex;justify-content:flex-end;margin-bottom:24px}
        .print-button{border:0;background:#176b4b;color:#fff;padding:12px 18px;font-weight:700;border-radius:4px;cursor:pointer}
        .report-brand{font-size:12px;font-weight:700;letter-spacing:1.5px;color:#176b4b}
        h1{font-size:28px;margin:10px 0 5px}h2{font-size:15px;margin:28px 0 12px}
        .muted{color:#66736b}.meta{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin:28px 0}
        .meta div{padding:12px 0;border-top:1px solid #dfe5df}.meta span{display:block;color:#66736b;font-size:11px;text-transform:uppercase;margin-bottom:6px}
        table{width:100%;border-collapse:collapse}th{text-align:left;font-size:10px;letter-spacing:.5px;color:#66736b;padding:10px 8px;border-bottom:1px solid #dfe5df}
        td{padding:11px 8px;border-bottom:1px solid #edf0ed;vertical-align:top}
        .summary{display:flex;gap:30px;justify-content:flex-end;margin:18px 0 28px}.summary strong{font-size:18px;display:block;margin-top:5px}
        .evidence{max-width:100%;max-height:340px;object-fit:contain;border:1px solid #dfe5df;padding:6px}
        .signatures{display:grid;grid-template-columns:1fr 1fr;gap:32px;margin-top:18px}
        .signature{border-bottom:1px solid #aeb8b0;min-height:100px;display:flex;align-items:flex-end}
        .signature img{max-width:100%;max-height:90px;object-fit:contain}.signature-label{margin-top:8px;color:#66736b;font-size:11px}
        .notes{white-space:pre-wrap;background:#f6f8f5;padding:14px}
        .footer{margin-top:34px;padding-top:14px;border-top:1px solid #dfe5df;color:#66736b;font-size:11px}
        @media(max-width:640px){.report-page{margin:0;padding:24px 16px}.meta{grid-template-columns:1fr 1fr}.summary{justify-content:flex-start;flex-wrap:wrap}}
        @media print{body{background:#fff;font-size:11px}.report-page{max-width:none;margin:0;padding:0;box-shadow:none}.report-actions{display:none}h2{break-after:avoid}table{break-inside:auto}tr{break-inside:avoid}.evidence{max-height:280px}}
      `}</style>
      <div className="report-actions"><PrintButton /></div>
      <div className="report-brand">{delivery.organization.name.toUpperCase()}</div>
      <h1>Delivery reconciliation report</h1>
      <p className="muted">A record of goods ordered, declared on the supplier waybill, and physically received.</p>
      <section className="meta">
        <div><span>Waybill number</span><b>{delivery.waybillNumber}</b></div>
        <div><span>Purchase order</span><b>{delivery.po.poNumber}</b></div>
        <div><span>Delivery date</span><b>{date}</b></div>
        <div><span>Supplier</span><b>{delivery.supplier.name}</b></div>
        <div><span>Delivery status</span><b>{delivery.status}</b></div>
        <div><span>Claim records</span><b>{delivery.claims.length}</b></div>
        <div><span>Driver</span><b>{delivery.driverName}</b></div>
        <div><span>Receiving storekeeper</span><b>{delivery.storekeeperName}</b></div>
        <div><span>Prepared</span><b>{new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(delivery.createdAt)}</b></div>
      </section>

      <h2>Quantity reconciliation</h2>
      <table>
        <thead><tr><th>ITEM</th><th>ORDERED</th><th>WAYBILL</th><th>PHYSICAL</th><th>PHYSICAL VS WAYBILL</th><th>CONDITION</th><th>SHORTAGE VALUE</th></tr></thead>
        <tbody>{delivery.lines.map((line) => (
          <tr key={line.id}>
            <td><b>{line.item.description}</b><br/><span className="muted">{line.uom}</span></td>
            <td>{quantity(line.qtyOrdered)}</td><td>{quantity(line.qtyWaybill)}</td><td>{quantity(line.qtyPhysical)}</td>
            <td>{quantity(line.variancePhysicalWaybill)}</td><td>{line.condition}{line.expiryDate ? ` · Expiry ${new Intl.DateTimeFormat("en-NG").format(line.expiryDate)}` : ""}</td>
            <td>{money(Math.max(0, line.varianceValue))}</td>
          </tr>
        ))}</tbody>
      </table>
      <div className="summary">
        <div><span className="muted">PO value of received lines</span><strong>{money(orderedValue)}</strong></div>
        <div><span className="muted">Potential shortage value</span><strong>{money(shortageValue)}</strong></div>
      </div>

      <h2>Supplier waybill evidence</h2>
      {delivery.waybillPhotoName ? <img className="evidence" src={`/api/deliveries/${delivery.id}/waybill-photo`} alt="Supplier waybill evidence" /> : <p className="muted">No waybill photo is attached.</p>}

      <h2>Receiving sign-off</h2>
      <div className="signatures">
        <div><div className="signature">{delivery.driverSignature ? <img src={delivery.driverSignature} alt="Driver signature" /> : null}</div><div className="signature-label">Driver signature · {delivery.driverName}</div></div>
        <div><div className="signature">{delivery.storekeeperSignature ? <img src={delivery.storekeeperSignature} alt="Storekeeper signature" /> : null}</div><div className="signature-label">Storekeeper signature · {delivery.storekeeperName}</div></div>
      </div>

      <h2>Notes and exceptions</h2>
      <div className="notes">{delivery.notes || "No additional notes recorded."}</div>
      {delivery.claims.length > 0 && <><h2>Supplier claims</h2><table><thead><tr><th>CLAIM DATE</th><th>AMOUNT</th><th>STATUS</th></tr></thead><tbody>{delivery.claims.map((claim) => <tr key={claim.id}><td>{new Intl.DateTimeFormat("en-NG", { dateStyle: "medium" }).format(claim.createdAt)}</td><td>{money(claim.amount)}</td><td>{claim.status}</td></tr>)}</tbody></table></>}
      <div className="footer">Generated from the Delivery & Waybill Reconciliation Tracker. This report records the quantities and evidence entered by the receiving team.</div>
    </main>
  );
}
