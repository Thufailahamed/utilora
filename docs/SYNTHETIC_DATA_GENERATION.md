# Synthetic Data Generation

Mock datasets are generated from a compact schema: `name:type` pairs separated by commas or newlines. Parentheses are respected, so `integer(1,999)` stays one field. Array fields use `tags[]:enum(a|b|c)`, and dotted names create nested objects (`address.city:city`).

Supported types: `string(min,max)`, `integer(min,max)`, `decimal(min,max,precision)`, `boolean`, `word`, `words(n)`, `sentence`, `lorem(n)`, `first_name`, `last_name`, `name`, `username`, `email`, `phone`, `company`, `job_title`, `city`, `country`, `street`, `zip`, `date`, `datetime`, `time`, `url`, `ipv4`, `color`, `uuid`, `currency`, `amount`, `enum(a|b|c)` and `null`.

Safety and honesty:

- Every record is synthetic. Names, companies and addresses are fictional and not verified people or places.
- Emails use reserved domains (`example.com`, `example.org`, `example.net`, `test.invalid`).
- Phone-style values use the US 555-01xx fictional range or the UK 01632 960xxx drama range. These conventions are not a global guarantee and the numbers may not be dialable.
- IPv4 values use the RFC 5737 documentation range `192.0.2.0/24`.
- CSV exports neutralise cells starting with `=`, `+`, `-` or `@`.
- XML text is escaped and element names sanitised. SQL string values are quote-escaped. HTML table cells are escaped.
- Duplicate or conflicting field paths are rejected; unknown types fail with a readable message.
- Record counts are capped at 500 for mock generators and 2,000 for the edge-case dataset.

Serialisations: JSON, CSV, XML, SQL `INSERT`, HTML tables and SQL `CREATE TABLE`. All generators accept a seed, so the same schema, count and seed reproduce the same dataset.
