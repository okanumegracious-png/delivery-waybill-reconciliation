export type Condition = "INTACT" | "DAMAGED" | "EXPIRED";
export function calculateReconciliation(input:{
  qtyOrdered:number;qtyWaybill:number;qtyPhysical:number;unitPrice:number;
  tolerancePercent:number;condition:Condition;expiryDate?:Date|null;today?:Date;
}) {
  const varianceWaybillPo=input.qtyWaybill-input.qtyOrdered;
  const variancePhysicalWaybill=input.qtyPhysical-input.qtyWaybill;
  const varianceValue=(input.qtyOrdered-input.qtyPhysical)*input.unitPrice;
  const tolerance=(input.tolerancePercent/100)*input.qtyOrdered;
  const expired=!!input.expiryDate&&input.expiryDate<(input.today||new Date());
  const exception=Math.abs(variancePhysicalWaybill)>tolerance||input.condition!=="INTACT"||expired;
  return {varianceWaybillPo,variancePhysicalWaybill,varianceValue,tolerance,expired,exception};
}