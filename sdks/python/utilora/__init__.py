"""Utilora developer API client."""
import json
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from urllib.parse import quote

class UtiloraError(Exception):
    def __init__(self, status: int, code: str):
        self.status = status
        self.code = code
        super().__init__(f"Utilora request failed: {status} {code}")

class Client:
    def __init__(self, base_url: str, api_key: str | None = None, timeout: float = 10):
        self.base_url = base_url.rstrip('/')
        self.api_key = api_key
        self.timeout = timeout

    def _request(self, path: str, body=None):
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        request = Request(f"{self.base_url}/api/v1/{path}", headers=headers, data=json.dumps(body).encode() if body is not None else None)
        try:
            with urlopen(request, timeout=self.timeout) as response:
                return json.load(response)
        except HTTPError as error:
            try:
                code = json.load(error).get("error", {}).get("code", "REQUEST_FAILED")
            except (ValueError, AttributeError):
                code = "REQUEST_FAILED"
            raise UtiloraError(error.code, code) from None

    def tools(self):
        return self._request("tools")

    def search(self, query: str):
        return self._request("tools/search", {"query": query})

    def describe(self, tool_id: str):
        return self._request(f"tools/{quote(tool_id, safe='')}")

    def execute(self, tool_id: str, inputs: dict):
        return self._request(f"tools/{quote(tool_id, safe='')}/execute", inputs)

    def status(self, execution_id: str):
        return self._request(f"executions/{quote(execution_id, safe='')}")

    def usage(self):
        return self._request("usage")

from .pdf_tools_generated import PDF_TOOL_IDS, PDF_TOOL_SCHEMAS  # noqa: E402,F401
