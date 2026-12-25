# Currency Data Providers

Currency conversion is the only Phase 7 converter that may use the network.
Rates are never embedded as constants and are never presented without a source
and timestamp.

## Provider

| Item                 | Value                                                                              |
| -------------------- | ---------------------------------------------------------------------------------- |
| Default provider     | Frankfurter API                                                                    |
| Endpoint             | `https://api.frankfurter.app/latest?from=USD` (historical: `/YYYY-MM-DD?from=USD`) |
| Underlying data      | European Central Bank reference rates                                              |
| API key              | None; no provider secret is bundled or exposed                                     |
| Response fields used | `base`, `date`, `rates`                                                            |
| Attribution          | Provider name and rate date are returned in every result                           |

The endpoint was reachable during Phase 7 verification and returned ECB
reference rates with a rate date. Availability is not guaranteed: the adapter
handles non-2xx responses, malformed payloads, missing currencies and network
failure with readable errors. Legal/commercial reuse terms should be reviewed
before a production launch; this engineering work does not claim legal
clearance.

## Manual rates

Tests and offline use can supply `rates`, `rateTimestamp` and `rateProvider` in
the tool context. Both timestamp and provider are mandatory so a manual fixture
cannot be mistaken for a live quote. The UI example labels this path
“Example fixture (not live).”

## Caching

- An in-process cache keeps rates for six hours per base/date pair.
- When the runtime exposes the Web/Cloudflare Cache API, the same payload is
  stored under a Utilora-internal cache key with a six-hour `Cache-Control`
  lifetime. Cloudflare's edge cache is therefore used when deployed; local
  Node tests simply use the in-process cache.
- Historical dates are cached separately from the latest rate.

## Failure behaviour

| Case                        | Behaviour                                                  |
| --------------------------- | ---------------------------------------------------------- |
| Provider HTTP error         | “The exchange-rate provider returned HTTP …” and no result |
| Malformed payload           | Explicit unexpected-response error                         |
| Unknown currency            | Named currency and rate date in the error                  |
| Offline                     | Network error propagates as a readable failure             |
| Stale cache                 | Entries older than six hours are ignored                   |
| Manual rates without source | Validation error before conversion                         |

No fallback rate is invented. A failed live lookup never silently becomes a different number.

## Minor units and formatting

ISO 4217 minor-unit conversion and `Intl.NumberFormat` currency formatting do
not fetch exchange rates. They are separate capabilities and clearly labelled
as presentation or exponent conversions, not purchasing-power conversions.
