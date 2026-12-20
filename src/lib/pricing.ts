export interface PrintSize {
  id: "18x24" | "24x36" | "70x100";
  label: string;
  /** Set a USD price (e.g. 180) when ready to display fixed pricing; null hides price */
  priceUsd: number | null;
  /** Prodigi Global Fine Art Poster SKU (update to match your chosen paper stock) */
  prodigiSku: string;
  /** Gelato Fine Art Poster productUid (update to match your chosen paper stock) */
  gelatoProductUid: string;
}

/**
 * Print-on-demand size catalog & pricing configuration.
 * To publish live prices, replace `null` with whole-dollar USD numbers.
 * To enable automated direct-to-consumer fulfillment, set PRODIGI_API_KEY
 * or GELATO_API_KEY in Vercel Project Settings -> Environment Variables.
 */
export const PRINT_SIZES: PrintSize[] = [
  {
    id: "18x24",
    label: '18×24"',
    priceUsd: null,
    prodigiSku: "GLOBAL-FAP-18X24",
    gelatoProductUid: "flat_450x600-mm-18x24-inch_200-gsm-uncoated_4-0_ver",
  },
  {
    id: "24x36",
    label: '24×36"',
    priceUsd: null,
    prodigiSku: "GLOBAL-FAP-24X36",
    gelatoProductUid: "flat_600x900-mm-24x36-inch_200-gsm-uncoated_4-0_ver",
  },
  {
    id: "70x100",
    label: "70×100 CM",
    priceUsd: null,
    prodigiSku: "GLOBAL-FAP-70X100CM",
    gelatoProductUid: "flat_700x1000-mm-28x40-inch_200-gsm-uncoated_4-0_ver",
  },
];

export function getPrintSize(id: string): PrintSize | undefined {
  return PRINT_SIZES.find((s) => s.id === id);
}

export function formatPrice(priceUsd: number | null): string | null {
  if (priceUsd === null) return null;
  return `$${priceUsd.toLocaleString("en-US")}`;
}
