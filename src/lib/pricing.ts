export type PrintFinish = "unframed" | "framed";

export interface PrintSize {
  id: "18x24" | "24x36" | "70x100";
  label: string;
  /** Set a USD price (e.g. 180) when ready to display fixed pricing; null hides price */
  priceUsd: number | null;
  /** Optional framed price; null hides price */
  framedPriceUsd: number | null;
  /** Prodigi SKUs verified against the live Prodigi Products API */
  prodigiSku: { unframed: string; framed: string };
  /** Gelato productUids (confirm framed UIDs in the Gelato catalog before enabling Gelato) */
  gelatoProductUid: { unframed: string; framed: string };
}

/**
 * Print-on-demand size catalog & pricing configuration.
 * To publish live prices, replace `null` with whole-dollar USD numbers.
 * To enable automated direct-to-consumer fulfillment, set PRODIGI_API_KEY
 * or GELATO_API_KEY in Vercel Project Settings -> Environment Variables.
 * Print files come from the server-only PRINT_MASTER_BASE_URL (see src/lib/pod.ts).
 */
export const PRINT_SIZES: PrintSize[] = [
  {
    id: "18x24",
    label: '18×24"',
    priceUsd: null,
    framedPriceUsd: null,
    prodigiSku: { unframed: "GLOBAL-FAP-18X24", framed: "GLOBAL-CFP-18X24" },
    gelatoProductUid: {
      unframed: "flat_450x600-mm-18x24-inch_200-gsm-uncoated_4-0_ver",
      framed:
        "frame_and_poster_product_frs_450x600-mm_frc_black_frm_wood_frp_w12xt22-mm_gt_plexiglass__pf_450x600-mm_pt_200-gsm-uncoated_cl_4-0_ct_none_prt_none_ver",
    },
  },
  {
    id: "24x36",
    label: '24×36"',
    priceUsd: null,
    framedPriceUsd: null,
    prodigiSku: { unframed: "GLOBAL-FAP-24X36", framed: "GLOBAL-CFP-24X36" },
    gelatoProductUid: {
      unframed: "flat_600x900-mm-24x36-inch_200-gsm-uncoated_4-0_ver",
      framed:
        "frame_and_poster_product_frs_600x900-mm_frc_black_frm_wood_frp_w12xt22-mm_gt_plexiglass__pf_600x900-mm_pt_200-gsm-uncoated_cl_4-0_ct_none_prt_none_ver",
    },
  },
  {
    id: "70x100",
    label: "70×100 CM",
    priceUsd: null,
    framedPriceUsd: null,
    prodigiSku: { unframed: "GLOBAL-FAP-28X40", framed: "GLOBAL-CFP-28X40" },
    gelatoProductUid: {
      unframed: "flat_700x1000-mm-28x40-inch_200-gsm-uncoated_4-0_ver",
      framed:
        "frame_and_poster_product_frs_700x1000-mm_frc_black_frm_wood_frp_w12xt22-mm_gt_plexiglass__pf_700x1000-mm_pt_200-gsm-uncoated_cl_4-0_ct_none_prt_none_ver",
    },
  },
];

export function getPrintSize(id: string): PrintSize | undefined {
  return PRINT_SIZES.find((s) => s.id === id);
}

export function parseFinish(value: unknown): PrintFinish | null {
  if (value === undefined || value === null || value === "") return "unframed";
  if (value === "unframed" || value === "framed") return value;
  return null;
}

export function formatPrice(priceUsd: number | null): string | null {
  if (priceUsd === null) return null;
  return `$${priceUsd.toLocaleString("en-US")}`;
}
