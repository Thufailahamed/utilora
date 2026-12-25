import type {
  searchTemplates,
  templateSchema,
} from "@utilora/tool-registry/templates";
export * from "./pdf-tools.generated.ts";
import type { ToolId, ToolInput, ToolOutput } from "@utilora/tool-registry";
export class UtiloraError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export class UtiloraClient {
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly timeout: number;
  constructor(baseUrl: string, apiKey?: string, timeout = 10000) {
    this.baseUrl = baseUrl;
    this.apiKey = apiKey;
    this.timeout = timeout;
  }
  private async request<T>(
    path: string,
    body?: unknown,
    signal?: AbortSignal,
  ): Promise<T> {
    const response = await fetch(new URL(`/api/v1/${path}`, this.baseUrl), {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(this.timeout)])
        : AbortSignal.timeout(this.timeout),
    });
    const result = await response.json();
    if (!response.ok)
      throw new UtiloraError(
        response.status,
        result.error?.code ?? "REQUEST_FAILED",
        result.error?.message ?? "Utilora request failed",
      );
    return result as T;
  }
  searchTemplates(query = "") {
    return this.request<ReturnType<typeof searchTemplates>>(
      "templates/search",
      { query },
    );
  }
  getTemplateSchema(id: string) {
    return this.request<NonNullable<ReturnType<typeof templateSchema>>>(
      "templates/" + encodeURIComponent(id),
    );
  }
  tools() {
    return this.request<unknown[]>("tools");
  }
  search(query: string) {
    return this.request<unknown[]>("tools/search", { query });
  }
  describe(id: string) {
    return this.request<unknown>(`tools/${encodeURIComponent(id)}`);
  }
  execute<T = unknown>(id: string, input: unknown, signal?: AbortSignal) {
    return this.request<{ id: string; state: string; output: T }>(
      `tools/${encodeURIComponent(id)}/execute`,
      input,
      signal,
    );
  }
  executeTyped<Id extends ToolId>(
    id: Id,
    input: ToolInput<Id>,
    signal?: AbortSignal,
  ) {
    return this.execute<ToolOutput<Id>>(id, input, signal);
  }
  status(id: string) {
    return this.request<unknown>(`executions/${encodeURIComponent(id)}`);
  }
  usage() {
    return this.request<unknown[]>("usage");
  }
}
