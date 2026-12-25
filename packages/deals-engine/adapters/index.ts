import type { Adapter } from "../types.ts";
import { cheapshark } from "./cheapshark.ts";
import { feed } from "./feed.ts";
import { gamerpower } from "./gamerpower.ts";
import { itch } from "./itch.ts";
import {
  gutendex,
  librivox,
  mslearn,
  opentextbooks,
  standardebooks,
} from "./learning.ts";
import { official } from "./official.ts";
import { openlist } from "./openlist.ts";

export const adapters: Record<string, Adapter> = {
  cheapshark,
  feed,
  gamerpower,
  itch,
  gutendex,
  librivox,
  mslearn,
  opentextbooks,
  standardebooks,
  official,
  openlist,
};
