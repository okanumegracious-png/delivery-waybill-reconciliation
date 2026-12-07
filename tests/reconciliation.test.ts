import test from "node:test";
import assert from "node:assert/strict";
import { calculateReconciliation, isLineException } from "../lib/reconciliation";
test("calculates the three-way variances and shortage value",()=>{
 const r=calculateReconciliation({qtyOrdered:10,qtyWaybill:12,qtyPhysical:7,unitPrice:50,tolerancePercent:0,condition:"INTACT",today:new Date("2026-01-01")});
 assert.equal(r.varianceWaybillPo,2);
 assert.equal(r.variancePhysicalWaybill,-5);
 assert.equal(r.varianceValue,150);
 assert.equal(r.exception,true);
});
test("does not flag variance exactly at supplier tolerance",()=>{
 const r=calculateReconciliation({qtyOrdered:100,qtyWaybill:100,qtyPhysical:95,tolerancePercent:5,unitPrice:10,condition:"INTACT",today:new Date("2026-01-01")});
 assert.equal(r.tolerance,5);
 assert.equal(r.exception,false);
});
test("flags damaged goods even when quantities match",()=>{
 const r=calculateReconciliation({qtyOrdered:3,qtyWaybill:3,qtyPhysical:3,unitPrice:200,tolerancePercent:2,condition:"DAMAGED",today:new Date("2026-01-01")});
 assert.equal(r.exception,true);
});
test("flags expired goods",()=>{
 const r=calculateReconciliation({qtyOrdered:1,qtyWaybill:1,qtyPhysical:1,unitPrice:1,tolerancePercent:0,condition:"INTACT",expiryDate:new Date("2025-12-31"),today:new Date("2026-01-01")});
 assert.equal(r.expired,true);
 assert.equal(r.exception,true);
});
test("does not report a variance inside supplier tolerance as an exception",()=>{
 assert.equal(isLineException({qtyOrdered:100,variancePhysicalWaybill:-3,tolerancePercent:5,condition:"INTACT",today:new Date("2026-01-01")}),false);
});
test("reports a variance beyond supplier tolerance as an exception",()=>{
 assert.equal(isLineException({qtyOrdered:100,variancePhysicalWaybill:-9,tolerancePercent:5,condition:"INTACT",today:new Date("2026-01-01")}),true);
});
test("read path and capture path agree on the same line",()=>{
 const r=calculateReconciliation({qtyOrdered:100,qtyWaybill:100,qtyPhysical:97,unitPrice:10,tolerancePercent:5,condition:"INTACT",today:new Date("2026-01-01")});
 assert.equal(r.exception,isLineException({qtyOrdered:100,variancePhysicalWaybill:r.variancePhysicalWaybill,tolerancePercent:5,condition:"INTACT",today:new Date("2026-01-01")}));
 assert.equal(r.exception,false);
});
