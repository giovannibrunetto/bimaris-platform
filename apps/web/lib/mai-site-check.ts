import "server-only";
import { lookup } from "node:dns/promises";
import { isPublicIPv4 } from "@/lib/mai-sources";

/**
 * Before a site is added: its name must resolve, over IPv4 (the MAI reads over IPv4 only), to
 * public addresses only. Any internal, local or reserved address refuses the whole site.
 */
export async function checkSiteHost(host: string, resolve: typeof lookup = lookup): Promise<"ok" | "no_dns" | "private"> {
  let addrs: { address: string; family: number }[];
  try {
    addrs = await resolve(host, { all: true, family: 4 });
  } catch {
    return "no_dns";
  }
  if (!addrs.length) return "no_dns";
  return addrs.every(a => isPublicIPv4(a.address)) ? "ok" : "private";
}
