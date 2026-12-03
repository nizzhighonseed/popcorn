param(
  [ValidateSet("qwen2.5-coder:1.5b")]
  [string]$Model = "qwen2.5-coder:1.5b"
)

$ErrorActionPreference = "Stop"
$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "../..")
Push-Location $repoRoot
try {
  if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw "Docker CLI is required. Install Docker Desktop and start its Linux container engine first."
  }

  Write-Host "Starting the local-only Ollama service and AI worker (no model is auto-downloaded)..." -ForegroundColor Cyan
  docker compose --profile local-ai up -d db redis api worker ollama ai-worker
  if ($LASTEXITCODE -ne 0) { throw "Docker Compose could not start the local AI services." }

  $ready = $false
  for ($attempt = 0; $attempt -lt 45; $attempt++) {
    docker compose exec -T ollama ollama list *> $null
    if ($LASTEXITCODE -eq 0) { $ready = $true; break }
    Start-Sleep -Seconds 2
  }
  if (-not $ready) { throw "Ollama did not become ready. Check: docker compose logs ollama" }

  Write-Host "Pulling the approved small Q4_K_M model tag: $Model" -ForegroundColor Cyan
  docker compose exec ollama ollama pull $Model
  if ($LASTEXITCODE -ne 0) { throw "Model pull failed. The app will continue with deterministic feedback until the local model is available." }

  docker compose exec ollama ollama show $Model
  if ($LASTEXITCODE -ne 0) { throw "Ollama could not verify the selected model." }

  Write-Host "Checking inference health through FastAPI..." -ForegroundColor Cyan
  docker compose exec -T api python -c "import json,sys,urllib.request; data=json.load(urllib.request.urlopen('http://ollama:11434/api/tags', timeout=3)); names=[m.get('name','') for m in data.get('models',[])]; ok=any(n.startswith('$Model') for n in names); print('Configured model available:', ok); sys.exit(0 if ok else 1)"
  if ($LASTEXITCODE -ne 0) { throw "FastAPI could not confirm the configured model through the private Ollama service." }
  Write-Host "Model ready. Sign in as an admin and refresh the Local AI service card to inspect GPU placement." -ForegroundColor Green
  Write-Host "To verify GPU offload after a request, run: docker compose exec ollama ollama ps" -ForegroundColor Yellow
}
finally {
  Pop-Location
}
