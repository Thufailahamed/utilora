import { Hono } from "hono";
import type { Bindings } from "../index.ts";
import { staffDeals } from "./admin.ts";
import { memberDeals } from "./member.ts";
import { merchantDeals } from "./merchant.ts";
import { publicDeals } from "./public.ts";

export const deals = new Hono<{ Bindings: Bindings }>();
for (const path of ["/member/*", "/merchant-portal/*", "/staff/*"])
  deals.use(path, async (c, next) => {
    c.header("Cache-Control", "no-store");
    await next();
  });
deals.route("/member", memberDeals);
deals.route("/merchant-portal", merchantDeals);
deals.route("/staff", staffDeals);
deals.route("/", publicDeals);
