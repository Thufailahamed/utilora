# Cost estimate

Play is static files. On Cloudflare Workers static assets, asset requests are not
billed as Worker invocations, so expected extra cost at launch is close to zero,
within the site's existing plan. This has not been measured. Confirm current
Cloudflare limits (file count and file size) and pricing before launch.
HexGL is the heaviest game.

With the online service on, each game start writes one counter row and signed-in players
add profile, run and score requests, all on the existing Worker and D1. Not measured.
