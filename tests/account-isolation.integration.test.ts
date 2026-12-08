import test from "node:test";
import assert from "node:assert/strict";

const baseUrl = process.env.BASE_URL || "http://127.0.0.1:3000";
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l0sAAAAASUVORK5CYII=", "base64");

type Account = { cookie: string; name: string; email: string };

async function register(name: string, email: string): Promise<Account> {
  const response = await fetch(`${baseUrl}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password: "Integration-Test-Password-2026!" }),
  });
  assert.equal(response.status, 201, await response.text());
  const cookie = response.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie, "signup must issue a session cookie");
  return { cookie, name, email };
}

async function api(account: Account, path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Cookie", account.cookie);
  return fetch(`${baseUrl}${path}`, { ...init, headers });
}

async function expectStatus(response: Response, expected: number) {
  if (response.status !== expected) {
    assert.fail(`Expected HTTP ${expected}, received ${response.status}: ${await response.text()}`);
  }
}

async function json(response: Response) {
  return response.json() as Promise<Record<string, any>>;
}

async function uploadPhoto(account: Account, path: string) {
  const form = new FormData();
  form.append("photo", new Blob([png], { type: "image/png" }), "evidence.png");
  return api(account, path, { method: "POST", body: form });
}

test("registration, purchasing, delivery, claims and evidence stay inside each account workspace", async () => {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const a = await register("Workspace Alpha", `alpha-${suffix}@example.invalid`);
  const b = await register("Workspace Beta", `beta-${suffix}@example.invalid`);

  const duplicate = await fetch(`${baseUrl}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: a.name, email: a.email, password: "Integration-Test-Password-2026!" }),
  });
  assert.equal(duplicate.status, 409, "duplicate account registration must be rejected");

  const supplierAResponse = await api(a, "/api/suppliers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: `Alpha Supplier ${suffix}`, tolerancePercent: 0 }),
  });
  await expectStatus(supplierAResponse, 201);
  const supplierA = await json(supplierAResponse);

  const supplierBResponse = await api(b, "/api/suppliers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: `Beta Supplier ${suffix}`, tolerancePercent: 0 }),
  });
  await expectStatus(supplierBResponse, 201);
  const supplierB = await json(supplierBResponse);

  const poAResponse = await api(a, "/api/purchase-orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      poNumber: `PO-ALPHA-${suffix}`, supplierId: supplierA.id, notes: "Isolation test",
      lines: [{ description: `Alpha test material ${suffix}`, qtyOrdered: 10, uom: "ea", unitPrice: 100 }],
    }),
  });
  await expectStatus(poAResponse, 201);
  const poA = await json(poAResponse);
  const poLineA = poA.lines[0];
  assert.ok(poLineA?.id);

  const poBResponse = await api(b, "/api/purchase-orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      poNumber: `PO-BETA-${suffix}`, supplierId: supplierB.id,
      lines: [{ description: `Beta test material ${suffix}`, qtyOrdered: 4, uom: "ea", unitPrice: 25 }],
    }),
  });
  await expectStatus(poBResponse, 201);

  const deliveryResponse = await api(a, "/api/deliveries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      date: new Date().toISOString(), waybillNumber: `WB-ALPHA-${suffix}`,
      supplierId: supplierA.id, poId: poA.id, driverName: "Test Driver", storekeeperName: "Test Storekeeper",
      lines: [{ poLineId: poLineA.id, qtyWaybill: 10, qtyPhysical: 7, condition: "INTACT" }],
    }),
  });
  await expectStatus(deliveryResponse, 201);
  const delivery = await json(deliveryResponse);
  const deliveryLine = delivery.lines[0];
  assert.ok(deliveryLine?.id);

  const alphaBootstrapResponse = await api(a, "/api/bootstrap");
  const betaBootstrapResponse = await api(b, "/api/bootstrap");
  assert.equal(alphaBootstrapResponse.status, 200);
  assert.equal(betaBootstrapResponse.status, 200);
  const alpha = await json(alphaBootstrapResponse);
  const beta = await json(betaBootstrapResponse);
  assert.ok(alpha.suppliers.some((item: any) => item.id === supplierA.id));
  assert.ok(alpha.purchaseOrders.some((item: any) => item.id === poA.id));
  assert.ok(alpha.deliveries.some((item: any) => item.id === delivery.id));
  assert.ok(alpha.claims.some((item: any) => item.deliveryId === delivery.id));
  assert.equal(beta.suppliers.some((item: any) => item.id === supplierA.id), false);
  assert.equal(beta.purchaseOrders.some((item: any) => item.id === poA.id), false);
  assert.equal(beta.deliveries.some((item: any) => item.id === delivery.id), false);
  assert.equal(beta.claims.some((item: any) => item.deliveryId === delivery.id), false);

  const foreignPoDelivery = await api(b, "/api/deliveries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      date: new Date().toISOString(), waybillNumber: `WB-FOREIGN-${suffix}`,
      supplierId: supplierA.id, poId: poA.id, driverName: "Test Driver", storekeeperName: "Test Storekeeper",
      lines: [{ poLineId: poLineA.id, qtyWaybill: 10, qtyPhysical: 10, condition: "INTACT" }],
    }),
  });
  assert.ok([400, 404].includes(foreignPoDelivery.status), "foreign supplier/PO references must be rejected");

  const claim = alpha.claims.find((item: any) => item.deliveryId === delivery.id);
  assert.ok(claim, "short delivery should create a claim");
  const foreignClaimUpdate = await api(b, `/api/claims/${claim.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "SUBMITTED" }),
  });
  assert.equal(foreignClaimUpdate.status, 404, "another account cannot update this claim");

  const waybillUpload = await uploadPhoto(a, `/api/deliveries/${delivery.id}/waybill-photo`);
  await expectStatus(waybillUpload, 200);
  const waybillOwnerRead = await api(a, `/api/deliveries/${delivery.id}/waybill-photo`);
  assert.equal(waybillOwnerRead.status, 200);
  assert.equal(waybillOwnerRead.headers.get("content-type"), "image/png");
  const waybillForeignRead = await api(b, `/api/deliveries/${delivery.id}/waybill-photo`);
  assert.equal(waybillForeignRead.status, 404);

  const linePhotoUpload = await uploadPhoto(a, `/api/delivery-lines/${deliveryLine.id}/photo`);
  await expectStatus(linePhotoUpload, 200);
  const linePhotoOwnerRead = await api(a, `/api/delivery-lines/${deliveryLine.id}/photo`);
  assert.equal(linePhotoOwnerRead.status, 200);
  const linePhotoForeignRead = await api(b, `/api/delivery-lines/${deliveryLine.id}/photo`);
  assert.equal(linePhotoForeignRead.status, 404);

  const foreignExtraction = await api(b, `/api/deliveries/${delivery.id}/extract-waybill`, { method: "POST" });
  assert.equal(foreignExtraction.status, 404, "another account cannot invoke OCR against private evidence");

  const foreignCopilotReview = await api(b, "/api/copilot", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ deliveryId: delivery.id, mode: "review" }),
  });
  assert.equal(foreignCopilotReview.status, 404, "another account cannot ask the Copilot to inspect private delivery data");

  const anonymousCopilotReview = await fetch(`${baseUrl}/api/copilot`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ deliveryId: delivery.id, mode: "review" }),
  });
  assert.equal(anonymousCopilotReview.status, 401, "Copilot requires an authenticated workspace session");
});
