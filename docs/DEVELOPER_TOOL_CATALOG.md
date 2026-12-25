# Developer Tool Catalog

Capabilities: **120** · unique functional tools: **13** · groups: **9**

A capability is a mode inside its tool. Reversed directions and aliases are not counted as separate tools.

| ID                       | Capability                           | Group                                | Tool                  | Fields                                                 |
| ------------------------ | ------------------------------------ | ------------------------------------ | --------------------- | ------------------------------------------------------ |
| `json_format`            | JSON Formatter                       | A · JSON and structured data         | `json_formatter`      | input, indent                                          |
| `json_minify`            | JSON Minifier                        | A · JSON and structured data         | `json_formatter`      | input                                                  |
| `json_validate`          | JSON Validator                       | A · JSON and structured data         | `json_formatter`      | input                                                  |
| `json_tree`              | JSON Tree Viewer                     | A · JSON and structured data         | `developer_json`      | input                                                  |
| `json_editor`            | JSON Editor                          | A · JSON and structured data         | `developer_json`      | input, indent                                          |
| `json_diff`              | JSON Diff Checker                    | A · JSON and structured data         | `developer_json`      | before, after                                          |
| `json_schema_validate`   | JSON Schema Validator                | A · JSON and structured data         | `developer_json`      | input, schema                                          |
| `json_schema_generate`   | JSON Schema Generator                | A · JSON and structured data         | `developer_json`      | input                                                  |
| `jsonpath_test`          | JSONPath Tester                      | A · JSON and structured data         | `developer_json`      | input, path                                            |
| `json_to_yaml`           | JSON to YAML                         | A · JSON and structured data         | `developer_json`      | input                                                  |
| `yaml_to_json`           | YAML to JSON                         | A · JSON and structured data         | `developer_json`      | input                                                  |
| `json_to_xml`            | JSON to XML                          | A · JSON and structured data         | `developer_json`      | input, root                                            |
| `xml_to_json`            | XML to JSON                          | A · JSON and structured data         | `developer_json`      | input                                                  |
| `json_to_typescript`     | JSON to TypeScript Types             | A · JSON and structured data         | `developer_json`      | input, name                                            |
| `json_to_csv`            | JSON to CSV                          | A · JSON and structured data         | `developer_json`      | input, delimiter                                       |
| `format_javascript`      | JavaScript Formatter                 | B · Code formatting and minification | `developer_code`      | input                                                  |
| `format_typescript`      | TypeScript Formatter                 | B · Code formatting and minification | `developer_code`      | input                                                  |
| `format_html`            | HTML Formatter                       | B · Code formatting and minification | `developer_code`      | input                                                  |
| `format_css`             | CSS Formatter                        | B · Code formatting and minification | `developer_code`      | input                                                  |
| `format_scss`            | SCSS Formatter                       | B · Code formatting and minification | `developer_code`      | input                                                  |
| `format_sql`             | SQL Formatter                        | B · Code formatting and minification | `developer_code`      | input                                                  |
| `format_xml`             | XML Formatter                        | B · Code formatting and minification | `developer_code`      | input                                                  |
| `format_yaml`            | YAML Formatter                       | B · Code formatting and minification | `developer_code`      | input                                                  |
| `format_markdown`        | Markdown Formatter                   | B · Code formatting and minification | `developer_code`      | input                                                  |
| `format_graphql`         | GraphQL Formatter                    | B · Code formatting and minification | `developer_code`      | input                                                  |
| `format_python`          | Python Formatter                     | B · Code formatting and minification | `developer_code`      | input                                                  |
| `minify_javascript`      | JavaScript Minifier                  | B · Code formatting and minification | `developer_code`      | input                                                  |
| `minify_css`             | CSS Minifier                         | B · Code formatting and minification | `developer_code`      | input                                                  |
| `minify_html`            | HTML Minifier                        | B · Code formatting and minification | `developer_code`      | input                                                  |
| `syntax_highlight`       | Code Syntax Highlighter              | B · Code formatting and minification | `developer_code`      | input, language                                        |
| `base64_codec`           | Base64 Encoder and Decoder           | C · Encoding and decoding            | `base64_converter`    | input, mode                                            |
| `url_codec`              | URL Encoder and Decoder              | C · Encoding and decoding            | `url_converter`       | input, mode, component                                 |
| `html_entities`          | HTML Entity Encoder and Decoder      | C · Encoding and decoding            | `developer_encoding`  | input, mode                                            |
| `unicode_escape`         | Unicode Escape Converter             | C · Encoding and decoding            | `developer_encoding`  | input, mode                                            |
| `ascii_convert`          | ASCII Converter                      | C · Encoding and decoding            | `developer_encoding`  | input, mode                                            |
| `utf8_inspect`           | UTF-8 Byte Inspector                 | C · Encoding and decoding            | `developer_encoding`  | input                                                  |
| `hex_codec`              | Hex Encoder and Decoder              | C · Encoding and decoding            | `developer_encoding`  | input, mode                                            |
| `binary_text`            | Binary Text Converter                | C · Encoding and decoding            | `developer_encoding`  | input, mode                                            |
| `base32_codec`           | Base32 Encoder and Decoder           | C · Encoding and decoding            | `developer_encoding`  | input, mode                                            |
| `base58_codec`           | Base58 Encoder and Decoder           | C · Encoding and decoding            | `developer_encoding`  | input, mode                                            |
| `base85_codec`           | Base85 Encoder and Decoder           | C · Encoding and decoding            | `developer_encoding`  | input, mode                                            |
| `quoted_printable`       | Quoted-Printable Encoder and Decoder | C · Encoding and decoding            | `developer_encoding`  | input, mode                                            |
| `punycode`               | Punycode Converter                   | C · Encoding and decoding            | `developer_encoding`  | input, mode                                            |
| `data_uri`               | Data URI Generator and Decoder       | C · Encoding and decoding            | `developer_encoding`  | input, mode, mime                                      |
| `jwt_decode`             | JWT Decoder and Inspector            | C · Encoding and decoding            | `developer_encoding`  | input                                                  |
| `hash_md5`               | MD5 Hash Generator                   | D · Cryptography and security        | `developer_crypto`    | input                                                  |
| `hash_sha1`              | SHA-1 Hash Generator                 | D · Cryptography and security        | `developer_crypto`    | input                                                  |
| `hash_sha256`            | SHA-256 Hash Generator               | D · Cryptography and security        | `sha256_checksum`     | input                                                  |
| `hash_sha384`            | SHA-384 Hash Generator               | D · Cryptography and security        | `developer_crypto`    | input                                                  |
| `hash_sha512`            | SHA-512 Hash Generator               | D · Cryptography and security        | `developer_crypto`    | input                                                  |
| `hash_sha3`              | SHA-3 Hash Generator                 | D · Cryptography and security        | `developer_crypto`    | input                                                  |
| `hash_blake2`            | BLAKE2 Hash Generator                | D · Cryptography and security        | `developer_crypto`    | input                                                  |
| `hmac_generate`          | HMAC Generator                       | D · Cryptography and security        | `developer_crypto`    | input, key, algorithm                                  |
| `aes_crypt`              | AES Encryption and Decryption        | D · Cryptography and security        | `developer_crypto`    | input, passphrase, mode                                |
| `rsa_keypair`            | RSA Key Pair Generator               | D · Cryptography and security        | `developer_crypto`    | bits                                                   |
| `rsa_crypt`              | RSA Encryption and Decryption        | D · Cryptography and security        | `developer_crypto`    | input, key, mode                                       |
| `sign_data`              | Digital Signature Generator          | D · Cryptography and security        | `developer_crypto`    | input, key                                             |
| `verify_signature`       | Digital Signature Verifier           | D · Cryptography and security        | `developer_crypto`    | input, key, signature                                  |
| `secure_token`           | Secure Random Token Generator        | D · Cryptography and security        | `developer_crypto`    | length, format                                         |
| `file_integrity`         | File Integrity Verifier              | D · Cryptography and security        | `sha256_checksum`     | expected, actual                                       |
| `color_format`           | Color Format Converter               | E · Web development and CSS          | `developer_web`       | input, to                                              |
| `wcag_contrast`          | WCAG Contrast Checker                | E · Web development and CSS          | `developer_web`       | foreground, background                                 |
| `css_gradient`           | CSS Gradient Generator               | E · Web development and CSS          | `developer_web`       | type, angle, colors                                    |
| `css_box_shadow`         | CSS Box Shadow Generator             | E · Web development and CSS          | `developer_web`       | x, y, blur, spread, color, inset                       |
| `css_text_shadow`        | CSS Text Shadow Generator            | E · Web development and CSS          | `developer_web`       | x, y, blur, color                                      |
| `css_border_radius`      | CSS Border Radius Generator          | E · Web development and CSS          | `developer_web`       | radius, unit                                           |
| `css_flexbox`            | CSS Flexbox Playground               | E · Web development and CSS          | `developer_web`       | direction, justify, align, gap, wrap                   |
| `css_grid`               | CSS Grid Playground                  | E · Web development and CSS          | `developer_web`       | columns, rows, gap                                     |
| `css_transform`          | CSS Transform Generator              | E · Web development and CSS          | `developer_web`       | translateX, translateY, rotate, scale, skew            |
| `css_animation`          | CSS Animation Generator              | E · Web development and CSS          | `developer_web`       | name, duration, timing, from, to                       |
| `css_transition`         | CSS Transition Generator             | E · Web development and CSS          | `developer_web`       | property, duration, timing, delay                      |
| `css_clip_path`          | CSS Clip Path Generator              | E · Web development and CSS          | `developer_web`       | shape, value                                           |
| `css_filter`             | CSS Filter Generator                 | E · Web development and CSS          | `developer_web`       | blur, brightness, contrast, saturate, grayscale, hue   |
| `css_media_query`        | CSS Media Query Builder              | E · Web development and CSS          | `developer_web`       | minWidth, maxWidth, orientation, scheme, reducedMotion |
| `responsive_viewport`    | Responsive Viewport Previewer        | E · Web development and CSS          | `developer_web`       | width, height, scale                                   |
| `http_request`           | HTTP API Request Tester              | F · API and networking               | `developer_api`       | url, method, headers, body, timeout                    |
| `http_headers`           | HTTP Header Inspector                | F · API and networking               | `developer_api`       | input                                                  |
| `curl_builder`           | cURL Command Builder                 | F · API and networking               | `developer_api`       | url, method, headers, body                             |
| `curl_to_javascript`     | cURL to JavaScript Converter         | F · API and networking               | `developer_api`       | input                                                  |
| `curl_to_python`         | cURL to Python Converter             | F · API and networking               | `developer_api`       | input                                                  |
| `http_status`            | HTTP Status Code Reference           | F · API and networking               | `developer_api`       | code                                                   |
| `mime_lookup`            | MIME Type Lookup                     | F · API and networking               | `developer_api`       | input                                                  |
| `url_parse`              | URL Parser                           | F · API and networking               | `developer_api`       | input                                                  |
| `query_builder`          | Query Parameter Builder              | F · API and networking               | `developer_api`       | input, baseUrl                                         |
| `ipv4_subnet`            | IPv4 Subnet Calculator               | F · API and networking               | `developer_api`       | cidr                                                   |
| `ipv6_calculator`        | IPv6 Address Calculator              | F · API and networking               | `developer_api`       | cidr                                                   |
| `cidr_convert`           | CIDR Converter                       | F · API and networking               | `developer_api`       | input                                                  |
| `ip_validate`            | IP Address Format Validator          | F · API and networking               | `developer_api`       | input                                                  |
| `dns_lookup`             | DNS Record Lookup                    | F · API and networking               | `developer_api`       | hostname, type, records                                |
| `websocket_test`         | WebSocket Testing Client             | F · API and networking               | `developer_api`       | url, message, live, frames                             |
| `sql_query_builder`      | SQL Query Builder                    | G · Database and data engineering    | `developer_database`  | table, columns, conditions, orderBy, limit             |
| `sql_insert_generator`   | SQL INSERT Statement Generator       | G · Database and data engineering    | `developer_database`  | table, columns, rows                                   |
| `csv_to_sql`             | CSV to SQL Converter                 | G · Database and data engineering    | `developer_database`  | table, input                                           |
| `json_to_sql`            | JSON to SQL Converter                | G · Database and data engineering    | `developer_database`  | table, input                                           |
| `sql_schema_visualizer`  | SQL Schema Visualizer                | G · Database and data engineering    | `developer_database`  | input                                                  |
| `csv_editor`             | CSV Editor                           | G · Database and data engineering    | `developer_database`  | input, operation, column                               |
| `csv_validator`          | CSV Validator                        | G · Database and data engineering    | `developer_database`  | input                                                  |
| `tsv_to_csv`             | TSV to CSV Converter                 | G · Database and data engineering    | `developer_database`  | input                                                  |
| `xml_schema_validator`   | XML Schema Validator                 | G · Database and data engineering    | `developer_database`  | input, schema                                          |
| `data_table_transform`   | Data Table Transformer               | G · Database and data engineering    | `developer_database`  | input, operation, columns                              |
| `regex_test`             | Regular Expression Tester            | H · Programming and debugging        | `developer_debugging` | pattern, flags, input, replacement                     |
| `regex_build`            | Regular Expression Builder           | H · Programming and debugging        | `developer_debugging` | literal, prefix, suffix, quantifier, case              |
| `regex_explain`          | Regular Expression Explainer         | H · Programming and debugging        | `developer_debugging` | pattern                                                |
| `code_diff`              | Code Diff Viewer                     | H · Programming and debugging        | `developer_debugging` | before, after                                          |
| `code_lines`             | Code Line Counter                    | H · Programming and debugging        | `developer_debugging` | input                                                  |
| `stack_trace`            | Stack Trace Formatter                | H · Programming and debugging        | `developer_debugging` | input                                                  |
| `cron_build`             | Cron Expression Builder              | H · Programming and debugging        | `developer_debugging` | minute, hour, day, month, weekday                      |
| `cron_explain`           | Cron Expression Explainer            | H · Programming and debugging        | `developer_debugging` | input, after                                           |
| `semver_compare`         | Semantic Version Comparator          | H · Programming and debugging        | `developer_debugging` | a, b                                                   |
| `dependency_constraint`  | Dependency Version Constraint Tester | H · Programming and debugging        | `developer_debugging` | version, constraint                                    |
| `dockerfile_builder`     | Dockerfile Builder                   | I · DevOps and configuration         | `developer_devops`    | base, workdir, install, build, start, port, multiStage |
| `docker_compose`         | Docker Compose Configuration Builder | I · DevOps and configuration         | `developer_devops`    | project, services                                      |
| `kubernetes_manifest`    | Kubernetes Manifest Builder          | I · DevOps and configuration         | `developer_devops`    | app, image, replicas, port, namespace                  |
| `git_builder`            | Git Command Reference and Builder    | I · DevOps and configuration         | `developer_devops`    | command, branch, message, count, commit, path          |
| `env_editor`             | Environment Variable File Editor     | I · DevOps and configuration         | `developer_devops`    | input, mode                                            |
| `gitignore_generator`    | .gitignore Generator                 | I · DevOps and configuration         | `developer_devops`    | stacks, extra                                          |
| `github_actions_builder` | GitHub Actions Workflow Builder      | I · DevOps and configuration         | `developer_devops`    | name, branch, nodeVersion, packageManager              |
| `openapi_validate`       | OpenAPI Specification Validator      | I · DevOps and configuration         | `developer_devops`    | input                                                  |
| `openapi_viewer`         | OpenAPI Specification Viewer         | I · DevOps and configuration         | `developer_devops`    | input                                                  |
| `toml_tool`              | TOML Formatter and Validator         | I · DevOps and configuration         | `developer_devops`    | input                                                  |
