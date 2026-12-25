# Agent Architecture

Local MCP calls the shared runtime. Remote MCP uses the official SDK transport and delegates authorized execution to REST, preventing direct access to execution adapters. The initial catalog exposes all 12 tools. Every remote execution reserves account quota before tool computation. Stdio and Streamable HTTP initialization, listing and execution were verified, including an actual local API gateway. OAuth and richer capability-specific discovery remain pending.
