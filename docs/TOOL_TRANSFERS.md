# Tool-to-Tool Transfer System

`@utilora/tool-transfer` lets users pass results between compatible Utilora tools without uploading or re-selecting files.

## Transfer payloads and store

```ts
type TransferPayload =
  | { kind: "file"; file: { name; mime; format; bytes; size } }
  | { kind: "files"; files: [...] }
  | { kind: "text"; text; format? }
  | { kind: "json"; value }
  | { kind: "number"; value; unit? }
  | { kind: "table"; columns; rows };
```

`createTransferStore()` is an in-memory, owner-scoped, expiring store (defaults: 80 entries, 128 MB total, 30 min TTL, cleanup/delete/list/stats/clearOwner). IDs are random `transfer_<uuid>`. `get`/`delete` require matching owner; mismatches return null/false so existence is not leaked. `TransferError` codes `TRANSFER_LIMIT`/`TRANSFER_QUOTA` enforce quotas. Bytes live in memory only, never in URLs.

## Compatibility mapping and mapping application

- `TRANSFER_MAPPINGS` maps target tool ids to accepted payload kinds/formats, label, and an input mapper. Reference targets include image resizer/compressor/converter/cropper/inspector, PDF inspector/previewer/extractor/rotator, sha256 checksum, JSON formatter, CSV inspector, CSV↔JSON, text encoding converter, word counter, media metadata inspector and ZIP creator.
- `findCompatibleTools(record)` only returns tools present in the live registry, excludes the source tool and rejects mappings that don't apply to the payload format.
- `prepareTransferInput(record, targetToolId, storeFile?)` builds target inputs. Structured file targets receive `{fileId}` from the provided `storeFile`; legacy tools (`image_inspector`, `sha256_checksum`) receive inline byte arrays; ZIP creator receives `files[].fileId`; text targets decode text payloads or UTF-8 text files; json targets handle JSON payloads/pretty text. Compatibility checks happen before apply.

## Website integration

- Result workbench builds a transfer payload from the result file/text or JSON output and shows "Open result in another compatible tool" for compatible live targets (`openTransferTarget`). Clicking creates a local transfer (`createLocalTransfer`) and navigates to `<target>?transfer=<id>`.
- The target tool page reads the query parameter on mount (`readLocalTransfer`), shows a banner "Temporary result ready from <source tool>" with expiry/privacy copy and **Apply to this tool** / Dismiss buttons. Nothing is applied or executed automatically.
- Applying calls `prepareTransferInput`, stores referenced bytes in the browser temporary store (`webFiles`), maps inputs (`bytes` Uint8Array for new tools, legacy byte arrays, zip entries, text/JSON fields), clears the URL parameter via `history.replaceState`, and leaves the user to review and run the tool. Errors/quota issues show a toast.
- Transfers remain local to the browser/session; no upload occurs. Expired/unknown IDs show no banner. Settings lists active transfer count and clears transfers with temporary files.

Workflow engine interoperability: workflow step outputs are mapped directly through typed bindings; transfers and workflows share the same ExecutionFiles/temporary file store and cleanup boundary, so future UI workflow wiring can use the same contracts.
