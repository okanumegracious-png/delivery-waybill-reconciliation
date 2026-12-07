export type Condition = "INTACT" | "DAMAGED" | "EXPIRED";

// Single source of truth for the exception rule.
// Shared by delivery capture, the dashboard/bootstrap read path and delivery close,
// so a within-tolerance variance is never reported as an exception anywhere.
export function isLineException(input:{
  qtyOrdered:number;variancePhysicalWaybill:number;tolerancePercent:number;
  condition:Condition;expiryDate?:Date|null;today?:Date;
}){
  const tolerance=(input.tolerancePercent/100)*input.qtyOrdered;
  const expired=!!input.expiryDate&&input.expiryDate<(input.today||new Date());
  return Math.abs(input.variancePhysicalWaybill)>tolerance||input.condition!=="INTACT"||expired;
}

export function calculateReconciliation(input:{
  qtyOrdered:number;qtyWaybill:number;qtyPhysical:number;unitPrice:number;
  tolerancePercent:number;condition:Condition;expiryDate?:Date|null;today?:Date;
}) {
  const varianceWaybillPo=input.qtyWaybill-input.qtyOrdered;
  const variancePhysicalWaybill=input.qtyPhysical-input.qtyWaybill;
  const varianceValue=(input.qtyOrdered-input.qtyPhysical)*input.unitPrice;
  const tolerance=(input.tolerancePercent/100)*input.qtyOrdered;
  const expired=!!input.expiryDate&&input.expiryDate<(input.today||new Date());
  const exception=isLineException({qtyOrdered:input.qtyOrdered,variancePhysicalWaybill,tolerancePercent:input.tolerancePercent,condition:input.condition,expiryDate:input.expiryDate,today:input.today});
  return {varianceWaybillPo,variancePhysicalWaybill,varianceValue,tolerance,expired,exception};
}
