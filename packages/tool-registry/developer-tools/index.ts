/** Phase 8 developer group tools, backed by the shared developer engine. */
import { DEVELOPER_GROUPS } from "@utilora/text-engine/developer";
import { categoryDeveloperTool, type DeveloperDefineFn } from "./shared.ts";

export function createDeveloperTools({
  define,
}: {
  define: DeveloperDefineFn;
}) {
  return DEVELOPER_GROUPS.map((group) => categoryDeveloperTool(define, group));
}
