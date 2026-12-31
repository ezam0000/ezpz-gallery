import type { Lot } from "./lots";

const gallery = "https://ezpz-gallery.vercel.app";
const escapeHtml = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const mono = "font-family:'Courier New',monospace;font-size:11px;line-height:16px;letter-spacing:1.4px;";
const serif = "font-family:Georgia,'Times New Roman',serif;";

export function enquiryReceipt(lot: Lot | undefined, ref: string) {
  // Only curated catalogue data and the server-generated reference enter this message.
  const url = lot ? gallery + "/?lot=" + encodeURIComponent(lot.id) : gallery + "/#work";
  const label = lot ? "View artwork" : "Visit gallery";
  const title = lot ? escapeHtml(lot.title) : "";
  const width = lot ? Math.min(408, Math.round(318 * lot.aspectRatio)) : 0;
  const subject = lot ? "Your enquiry about " + lot.title + " — EZPZ Gallery" : "Your enquiry — EZPZ Gallery";
  const message = "We’ve received your message and will get back to you by email.";
  const text = ["Thank you for your enquiry.", "", message, "", ...(lot ? [lot.lotCode + " · " + lot.title] : []), label + " — " + url, "", "Reference " + ref, "EZPZ Gallery"].join("\n");
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(subject)}</title>
<style>@media only screen and (max-width:520px){.pad{padding-left:21px!important;padding-right:21px!important}.wrap{padding:12px!important}.headline{font-size:32px!important;line-height:36px!important}.stage{padding:24px 16px!important}}</style>
</head><body style="margin:0;padding:0;background:#ebe9e4;color:#201e1b;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${message} Your reference is ${ref}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ebe9e4">
<tr><td class="wrap" align="center" style="padding:32px 16px">
<!--[if mso]><table role="presentation" width="560" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#fffefa" style="max-width:560px;background:#fffefa;color:#201e1b">
<tr><td class="pad" style="padding:34px 38px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td valign="middle"><a href="${gallery}" style="color:#201e1b"><img src="${gallery}/assets/ezpz-chop-ink.png" width="105" height="24" alt="EZPZ" style="display:block;border:0"></a></td>
<td align="right" valign="middle" style="${mono}color:#5a5750;letter-spacing:1px">REF ${ref}</td></tr></table>
</td></tr>
<tr><td class="pad" style="padding:38px 38px 26px">
<h1 class="headline" style="${serif}font-size:40px;font-weight:400;letter-spacing:-1.35px;line-height:44px;margin:0 0 14px">Thank you for your&nbsp;enquiry.</h1>
<p style="font:16px/25px Arial,Helvetica,sans-serif;color:#504f49;margin:0">${message}</p>
</td></tr>
${lot ? `<tr><td class="pad" style="padding:0 38px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${lot.showcaseBg}">
<tr><td class="stage" align="center" style="padding:30px 22px">
<a href="${url}" style="color:#201e1b;text-decoration:none"><img src="${gallery}${escapeHtml(lot.image)}" width="${width}" alt="${title}" style="display:block;width:${width}px;max-width:100%;height:auto;border:0;box-shadow:0 3px 5px #0002,0 12px 22px #0002"></a>
</td></tr></table></td></tr>
<tr><td class="pad" align="center" style="padding:22px 38px 0">
<div style="${mono}color:#615e57">${lot.lotCode}</div>
<h2 style="${serif}font-size:29px;font-weight:400;line-height:35px;margin:4px 0 0">${title}</h2>
</td></tr>` : ""}
<tr><td class="pad" align="center" style="padding:${lot ? 22 : 0}px 38px 38px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#201f1c" style="mso-padding-alt:17px 18px">
<a href="${url}" style="${mono}font-weight:bold;letter-spacing:2px;display:block;padding:17px 18px;color:#fffefa;text-decoration:none">${label.toUpperCase()} &nbsp; &#8599;</a>
</td></tr></table></td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
  return { subject, html, text };
}
