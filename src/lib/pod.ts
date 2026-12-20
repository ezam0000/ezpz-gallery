import type { Lot } from "./lots";
import type { PrintSize } from "./pricing";

export interface ShippingAddress {
  name: string;
  email: string;
  line1: string;
  city: string;
  state: string;
  postalCode: string;
  countryCode: string;
}

export interface PodOrderRequest {
  lot: Lot;
  size: PrintSize;
  shipping: ShippingAddress;
  originUrl: string;
}

export interface PodOrderResult {
  ok: boolean;
  provider: "prodigi" | "gelato" | "request";
  orderRef: string;
  message: string;
}

function makeRef(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `EZPZ-${rand}`;
}

/**
 * Direct-to-consumer POD fulfillment dispatcher.
 * - If PRODIGI_API_KEY is set: submits directly to Prodigi v4 Orders API.
 * - Else if GELATO_API_KEY is set: submits directly to Gelato v4 Orders API.
 * - Otherwise: returns a clean confirmation reference so the storefront works
 *   immediately before fulfillment keys are configured in Vercel env vars.
 */
export async function submitPodOrder(req: PodOrderRequest): Promise<PodOrderResult> {
  const assetUrl = `${req.originUrl.replace(/\/$/, "")}${req.lot.image}`;
  const merchantRef = makeRef();

  const prodigiKey = process.env.PRODIGI_API_KEY;
  if (prodigiKey) {
    const base =
      process.env.PRODIGI_ENV === "live"
        ? "https://api.prodigi.com/v4.0"
        : "https://api.sandbox.prodigi.com/v4.0";

    const res = await fetch(`${base}/Orders`, {
      method: "POST",
      headers: {
        "X-API-Key": prodigiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        merchantReference: merchantRef,
        shippingMethod: "Standard",
        recipient: {
          name: req.shipping.name,
          email: req.shipping.email,
          address: {
            line1: req.shipping.line1,
            townOrCity: req.shipping.city,
            stateOrCounty: req.shipping.state,
            postalOrZipCode: req.shipping.postalCode,
            countryCode: req.shipping.countryCode.toUpperCase(),
          },
        },
        items: [
          {
            merchantReference: `${req.lot.id}-${req.size.id}`,
            sku: req.size.prodigiSku,
            copies: 1,
            sizing: "fillPrintArea",
            assets: [{ printArea: "default", url: assetUrl }],
          },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Prodigi order failed (${res.status}): ${errText.slice(0, 200)}`);
    }

    const data = (await res.json()) as { order?: { id?: string } };
    return {
      ok: true,
      provider: "prodigi",
      orderRef: data.order?.id ?? merchantRef,
      message: "PRINT ORDER SUBMITTED",
    };
  }

  const gelatoKey = process.env.GELATO_API_KEY;
  if (gelatoKey) {
    const res = await fetch("https://order.gelatoapis.com/v4/orders", {
      method: "POST",
      headers: {
        "X-API-KEY": gelatoKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        orderType: "order",
        orderReferenceId: merchantRef,
        customerReferenceId: req.shipping.email,
        currency: "USD",
        items: [
          {
            itemReferenceId: `${req.lot.id}-${req.size.id}`,
            productUid: req.size.gelatoProductUid,
            files: [{ type: "default", url: assetUrl }],
            quantity: 1,
          },
        ],
        shippingAddress: {
          firstName: req.shipping.name.split(" ")[0] || req.shipping.name,
          lastName: req.shipping.name.split(" ").slice(1).join(" ") || "-",
          addressLine1: req.shipping.line1,
          city: req.shipping.city,
          state: req.shipping.state,
          postCode: req.shipping.postalCode,
          country: req.shipping.countryCode.toUpperCase(),
          email: req.shipping.email,
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Gelato order failed (${res.status}): ${errText.slice(0, 200)}`);
    }

    const data = (await res.json()) as { id?: string };
    return {
      ok: true,
      provider: "gelato",
      orderRef: data.id ?? merchantRef,
      message: "PRINT ORDER SUBMITTED",
    };
  }

  return {
    ok: true,
    provider: "request",
    orderRef: merchantRef,
    message: "REQUEST RECEIVED",
  };
}
