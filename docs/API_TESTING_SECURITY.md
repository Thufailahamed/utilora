# API Testing Security

The HTTP tester is a local developer aid, not an open proxy.

- Only `http:`, `https:` (and `data:` for the deterministic example) are accepted.
- Embedded credentials, `localhost`, `.local`, and literal private/loopback IPv4 or IPv6 ranges are rejected.
- Redirects are not followed; the response status or opaque redirect is reported.
- Requests have a bounded timeout (0.5–30 s), bounded body and header inputs, and no file upload.
- The network group is not exposed on the remote API Worker. It runs in the user's browser, local MCP server, CLI or SDK.
- Browser requests are subject to CORS and CSP. A failed browser request is explained as a possible CORS/network restriction, not as proof that the server is down.
- DNS uses DNS-over-HTTPS with a validated hostname and bounded timeout; a deterministic records fixture can be supplied for testing.
- WebSocket URLs are restricted to `ws:`/`wss:`, private destinations are blocked, live mode has an 8-second timeout and a warning that the message is sent to the remote endpoint.
- No provider key or internal infrastructure endpoint is exposed.

Residual risk: hostname-to-private-IP rebinding is not fully solved by client-side checks. For that reason the network group is not advertised on the remote server environment.
