<#
  Start SE Academy from the offline zip on Windows (PowerShell 5.1+ or PowerShell 7).
    Right-click > Run with PowerShell, or:  powershell -ExecutionPolicy Bypass -File .\start.ps1
    .\start.ps1 -Port 8080
    .\start.ps1 -NoBrowser
  Uses Python 3 when installed (start.py); otherwise serves site\ with a built-in
  PowerShell web server (System.Net.HttpListener). Stop with Ctrl+C.
#>
param(
  [int]$Port = 0,
  [switch]$NoBrowser
)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

# 1) Python, if present (same behaviour on every OS).
foreach ($py in @('py', 'python3', 'python')) {
  $cmd = Get-Command $py -ErrorAction SilentlyContinue
  if ($cmd -and $cmd.Source -notlike '*WindowsApps*') {
    $pyArgs = @()
    if ($py -eq 'py') { $pyArgs += '-3' }
    & $py @pyArgs -c "import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)" 2>$null
    if ($LASTEXITCODE -eq 0) {
      $pyArgs += 'start.py'
      if ($Port -gt 0) { $pyArgs += @('--port', "$Port") }
      if ($NoBrowser) { $pyArgs += '--no-browser' }
      & $py @pyArgs
      exit $LASTEXITCODE
    }
  }
}

# 2) Built-in PowerShell server.
$Site = Join-Path $PSScriptRoot 'site'
if (-not (Test-Path (Join-Path $Site 'index.html'))) {
  Write-Error "Cannot find $Site\index.html. Run this script from the unzipped se-academy folder."
}

function Test-PortFree([int]$p) {
  try {
    $l = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $p)
    $l.Start(); $l.Stop(); return $true
  } catch { return $false }
}

if ($Port -le 0) {
  foreach ($p in 47321..47340) { if (Test-PortFree $p) { $Port = $p; break } }
  if ($Port -le 0) {
    $l = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
    $l.Start(); $Port = $l.LocalEndpoint.Port; $l.Stop()
  }
} elseif (-not (Test-PortFree $Port)) {
  Write-Error "Port $Port is in use. Choose another with -Port."
}

$Types = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript'; '.mjs' = 'text/javascript'; '.css' = 'text/css'
  '.json' = 'application/json'; '.webmanifest' = 'application/manifest+json'; '.svg' = 'image/svg+xml'
  '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.webp' = 'image/webp'; '.wasm' = 'application/wasm'
  '.zip' = 'application/zip'; '.txt' = 'text/plain; charset=utf-8'; '.woff2' = 'font/woff2'
}

$Url = "http://localhost:$Port/"
$Listener = [System.Net.HttpListener]::new()
$Listener.Prefixes.Add($Url)
$Listener.Start()
Write-Host "SE Academy is running at $Url"
if ($Port -ne 47321) { Write-Host "Note: port 47321 was busy. Progress saved at another port stays with that port." }
Write-Host 'Press Ctrl+C to stop.'
if (-not $NoBrowser) { Start-Process $Url }

$SiteFull = [System.IO.Path]::GetFullPath($Site)
try {
  while ($Listener.IsListening) {
    $ctx = $Listener.GetContext()
    $res = $ctx.Response
    try {
      $path = [System.Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
      $file = [System.IO.Path]::GetFullPath((Join-Path $SiteFull ($path.TrimStart('/') -replace '/', '\')))
      $status = 200
      if (-not $file.StartsWith($SiteFull, [System.StringComparison]::OrdinalIgnoreCase)) {
        $status = 403; $file = $null
      } elseif (Test-Path -LiteralPath $file -PathType Container) {
        if (-not $path.EndsWith('/')) {
          $res.StatusCode = 301; $res.RedirectLocation = "$path/"; $res.Close(); continue
        }
        $file = Join-Path $file 'index.html'
      }
      if (-not $file -or -not (Test-Path -LiteralPath $file -PathType Leaf)) {
        if ($status -eq 200) { $status = 404 }
        $file = Join-Path $SiteFull '404.html'
      }
      $bytes = [System.IO.File]::ReadAllBytes($file)
      $ext = [System.IO.Path]::GetExtension($file).ToLowerInvariant()
      $res.StatusCode = $status
      $res.ContentType = if ($Types.ContainsKey($ext)) { $Types[$ext] } else { 'application/octet-stream' }
      $res.Headers.Add('Cache-Control', 'no-cache')
      $res.ContentLength64 = $bytes.Length
      if ($ctx.Request.HttpMethod -ne 'HEAD') { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
    } catch {
      try { $res.StatusCode = 500 } catch {}
    } finally {
      $res.Close()
    }
  }
} finally {
  $Listener.Stop()
}
