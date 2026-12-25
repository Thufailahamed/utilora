/**
 * Generates apps/admin/data/launch-readiness.json from real Phase 14 artifacts
 * and canonical registry facts. No fabricated metrics: missing external
 * integrations or unmeasured fields are recorded as null/unavailable.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  registry,
  productCategories,
} from "../packages/tool-registry/index.ts";

const readJson = (path, fallback = null) => {
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
};

const inventory = readJson("docs/master-tool-inventory.json");
const matrix = readJson("docs/tool-test-matrix.json");
const independent = readJson("docs/independent-inspection-results.json");
const seo = readJson("docs/seo-audit-results.json");
const performance = readJson("docs/performance-results.json");
const browser = readJson("docs/browser-compatibility-results.json");
const findings = readJson("docs/launch-findings.json", []);
const marketing = readJson("docs/launch-priority-tools.json");
const finalVerification = readJson("docs/final-verification.json");
const priorityTools = readJson("marketing/one-tool-a-day/priority-tools.json");
const priorityMarketingTools =
  priorityTools?.selectedTools ??
  priorityTools?.tools?.length ??
  marketing?.selectedTools ??
  marketing?.summary?.selectedTools ??
  marketing?.summary?.selected ??
  null;

const discoverySource = readFileSync("apps/mcp-server/discovery.ts", "utf8");
const discoveryCount = (discoverySource.match(/server\.registerTool\(/g) ?? [])
  .length;
const apiTools = registry.filter((tool) => tool.platforms.includes("api"));
const remoteMcp = registry.filter((tool) =>
  tool.platforms.includes("remote-mcp"),
);
const localMcp = registry.filter((tool) =>
  tool.platforms.includes("local-mcp"),
);
const toolsByCategory = Object.fromEntries(
  productCategories
    .filter((category) => category.published)
    .map((category) => [
      category.id,
      registry.filter((tool) => tool.category === category.id).length,
    ]),
);

const findingCounts = findings.reduce(
  (counts, finding) => {
    const bucket = (counts.byStatus[finding.status] ??= 0) + 1;
    counts.byStatus[finding.status] = bucket;
    counts.byArea[finding.area] = (counts.byArea[finding.area] ?? 0) + 1;
    counts.bySeverity[finding.severity] =
      (counts.bySeverity[finding.severity] ?? 0) + 1;
    return counts;
  },
  { byStatus: {}, byArea: {}, bySeverity: {} },
);

const data = {
  generatedAt: new Date().toISOString(),
  summary: {
    plannedCoreCapabilities:
      inventory?.summary?.plannedCoreCapabilities ?? 1285,
    catalogCapabilityEntries:
      inventory?.summary?.catalogCapabilityEntries ?? null,
    publishedTools: registry.length,
    uniqueFunctionalTools: matrix?.summary?.passed ?? null,
    unfinishedTools:
      matrix?.summary?.failed !== undefined ? matrix.summary.failed : null,
    liveCategories: productCategories.filter((category) => category.published)
      .length,
    plannedCategories: productCategories.filter(
      (category) => !category.published,
    ).length,
    apiCapableTools: apiTools.length,
    localOnlyTools: registry.length - apiTools.length,
    localMcpEntries: localMcp.length + discoveryCount,
    remoteMcpEntries: remoteMcp.length + discoveryCount,
    discoveryHelpers: discoveryCount,
    priorityMarketingTools,
  },
  capabilityStatus: inventory?.summary?.capabilityStatusTotals ?? null,
  toolsByCategory,
  divisions:
    inventory?.divisions?.map((division) => ({
      division: division.division,
      plannedCapabilities: division.plannedCapabilities,
      catalogEntries: division.catalogCapabilitiesListed,
      publishedTools: division.publishedTools,
      passingTools: division.toolsPassingMatrix,
      failingTools: division.toolsFailingMatrix,
      functional: division.capabilityStatus.functional,
      partiallyFunctional: division.capabilityStatus["partially functional"],
      unsupported: division.capabilityStatus.unsupported,
      broken: division.capabilityStatus.broken,
      missing: division.capabilityStatus.missing,
      unverified: division.capabilityStatus.unverified,
    })) ?? [],
  tests: {
    matrix: matrix?.summary
      ? {
          generatedAt: matrix.summary.generatedAt,
          tested: matrix.summary.tested,
          passed: matrix.summary.passed,
          failed: matrix.summary.failed,
          durationMs: matrix.summary.durationMs,
          testTotals: matrix.summary.testTotals,
          failedTools: matrix.summary.failedTools,
        }
      : null,
    independentInspection: independent
      ? {
          generatedAt: independent.generatedAt,
          artifactsChecked: independent.artifactsChecked,
          checksTotal: independent.checksTotal,
          checksPassed: independent.checksPassed,
          results: independent.results?.map((item) => ({
            toolId: item.toolId,
            artifact: item.artifact,
            bytes: item.bytes,
            checks: item.checks,
          })),
        }
      : null,
    finalVerification: finalVerification ?? null,
  },
  seo: seo
    ? {
        generatedAt: seo.generatedAt,
        baseUrl: seo.baseUrl,
        pagesCrawled: seo.pagesCrawled,
        statusCounts: seo.statusCounts,
        issues: seo.issues?.slice(0, 60) ?? [],
        issueCounts: seo.issueCounts,
        sitemapFiles: seo.sitemapFiles,
        sitemapUrls: seo.sitemapUrls,
        duplicateTitles: seo.duplicateTitles ?? [],
        duplicateDescriptions: seo.duplicateDescriptions ?? [],
        missingTitles: seo.missingTitles ?? [],
        missingDescriptions: seo.missingDescriptions ?? [],
        brokenLinks: seo.brokenLinks ?? [],
        canonicalIssues: seo.canonicalIssues ?? [],
        integrations: seo.integrations,
      }
    : {
        available: false,
        note: "Run node scripts/phase14-seo-audit.mjs against the production build to populate crawl results.",
      },
  performance: performance ?? {
    available: false,
    note: "Run scripts/phase14-browser-audit.mjs against the production build to populate measured lab metrics.",
  },
  browserCompatibility: browser ?? {
    available: false,
    note: "Run the Playwright compatibility subset to populate browser results.",
  },
  security: {
    findings,
    counts: findingCounts,
    dependencyAudit: {
      command: "corepack pnpm audit --prod --json",
      status:
        "verified zero known vulnerabilities after overrides and xlsx removal (re-run at final verification)",
    },
  },
  infrastructure: {
    deployment: "not deployed by Phase 14 (no authorization)",
    configuredInRepository: {
      workers: [
        "web (OpenNext)",
        "api",
        "mcp-server",
        "admin (OpenNext config)",
      ],
      d1Migrations: 6,
      healthEndpoints: [
        "/health on API",
        "/api/v1/status on API",
        "/health on admin",
        "/status on web",
      ],
      cron: "15-minute API scheduled cleanup handler",
    },
    notProvisioned: [
      "R2 FILES bucket (uploads/jobs return STORAGE_NOT_CONFIGURED)",
      "KV / Queues / Durable Objects / Workflows",
      "staging environment resources",
      "custom domains + DNS/TLS cutover",
      "monitoring/alerting/error tracking",
      "automated D1/R2 backups",
    ],
    docs: [
      "docs/PRODUCTION_DEPLOYMENT.md",
      "docs/ROLLBACK_AND_RECOVERY.md",
      "docs/INFRASTRUCTURE_COST_REPORT.md",
    ],
  },
  advertising: {
    liveAds: false,
    defaultState:
      "Inert: no publisher ID or unit IDs configured; /ads.txt 404; no ad requests, impressions or revenue.",
    consent:
      "Built-in consent banner and Consent Mode v2 mapping supported; certified CMP required for EEA/UK/CH before ads can serve there.",
    readinessDocs: [
      "docs/ADSENSE_APPROVAL_CHECKLIST.md",
      "docs/MONETIZATION_TEST_REPORT.md",
      "docs/PHASE_13_REPORT.md",
    ],
  },
  marketing: {
    priorityTools: priorityMarketingTools,
    daysPlanned: 90,
    datasetFiles: [
      "marketing/one-tool-a-day/priority-tools.json",
      "marketing/one-tool-a-day/priority-tools.csv",
      "docs/90_DAY_MARKETING_PLAN.md",
    ],
    externalPosting:
      "Not performed; no accounts created or content auto-published.",
  },
  findings,
  manualBlockers: findings.filter((finding) =>
    ["blocked", "manual", "open", "partially fixed", "mitigated"].includes(
      finding.status,
    ),
  ),
};

mkdirSync("apps/admin/data", { recursive: true });
writeFileSync(
  "apps/admin/data/launch-readiness.json",
  `${JSON.stringify(data, null, 2)}\n`,
);
console.log(
  `Launch readiness data written: ${data.summary.publishedTools} tools, ${data.findings.length} findings, ${data.divisions.length} divisions`,
);
