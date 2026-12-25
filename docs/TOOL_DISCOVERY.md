# Tool Discovery

`searchTools(query,platform)` filters by platform and metadata substrings and ranks name prefix matches. REST provides `POST /api/v1/tools/search` and local/remote MCP expose `search_tools`. Category listing is generated from published entries. The initial search also supports one-edit typo matching. Future catalog scale requires indexed matching and cost/permissions filters.
