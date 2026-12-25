# Tool Schemas

Zod schemas serve as runtime validators and JSON Schema generation inputs. `metadata(tool)` removes executable functions and exports schemas for discovery and OpenAPI. The implementation has strict finite-number and bounded string/byte array constraints. Cross-field refinements are enforced by runtime validation. Version compatibility must be handled before changing established contracts.
