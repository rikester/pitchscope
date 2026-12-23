param(
    [Parameter(Mandatory = $true)]
    [string]$CheckoutUrl
)

$ErrorActionPreference = "Stop"

if ($CheckoutUrl -notmatch '^https://buy\.stripe\.com/|^https://checkout\.stripe\.com/|^https://.+\.lemonsqueezy\.com/') {
    Write-Error "CheckoutUrl must be a valid Stripe Payment Link or Lemon Squeezy URL."
    exit 1
}

$targets = @(
    "web/dist/index.html",
    "extension/src/audit-core.js",
    "extension/src/popup.html",
    "extension/src/report.html"
)

foreach ($rel in $targets) {
    $full = Join-Path $PSScriptRoot $rel
    if (-not (Test-Path $full)) { continue }
    $content = Get-Content -Raw -Path $full
    $updated = $content.Replace("https://pitchscope.louis-gilson.workers.dev/#pricing", $CheckoutUrl)
    if ($rel -eq "web/dist/index.html") {
        $updated = $updated -replace 'data-stripe-cta="pro" href="[^"]+"', ('data-stripe-cta="pro" href="' + $CheckoutUrl + '"')
    }
    Set-Content -Path $full -Value $updated -NoNewline
    Write-Output "Wired checkout URL into $rel"
}

Write-Output "Re-running tests and rebuilding extension packages..."
npm test
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Output "Deploying updated Cloudflare Worker..."
npx --yes wrangler deploy
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Output "Done! Stripe checkout link is live across PitchScope web storefront and rebuilt extension ZIPs."
