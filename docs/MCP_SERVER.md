# Mcp Server

The local entry point is `node apps/mcp-server/index.ts`. It registers canonical schemas with the TypeScript MCP SDK and exposes search and category listing. Remote `remote.ts` uses stateless Streamable HTTP and checks bearer credentials through REST. SDK protocol tests and disposable local Remote MCP Worker execution passed. Official MCP Inspector CLI listed all 15 tools and executed the percentage calculator with a result of 30. Specific external-client compatibility remains unverified.
