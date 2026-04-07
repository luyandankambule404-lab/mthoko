# Push this project to GitHub (run in PowerShell from the thokman folder).
# If Git was just installed, close and reopen Cursor/terminal first.

$ErrorActionPreference = "Stop"

$gitCandidates = @(
  "git",
  "${env:ProgramFiles}\Git\cmd\git.exe",
  "${env:ProgramFiles}\Git\bin\git.exe",
  "${env:ProgramFiles(x86)}\Git\cmd\git.exe"
)

$git = $null
foreach ($c in $gitCandidates) {
  if ($c -eq "git") {
    $found = Get-Command git -ErrorAction SilentlyContinue
    if ($found) { $git = $found.Source; break }
  } elseif (Test-Path $c) {
    $git = $c
    break
  }
}

if (-not $git) {
  Write-Host "Git not found. Install Git for Windows, then CLOSE and REOPEN Cursor, and run this script again."
  Write-Host "Download: https://git-scm.com/download/win"
  exit 1
}

Write-Host "Using: $git"
& $git --version

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $repoRoot

if (-not (Test-Path ".git")) {
  & $git init
}

& $git add .
& $git commit -m "Initial deploy-ready global stories website" 2>$null
if ($LASTEXITCODE -ne 0) {
  Write-Host "Nothing to commit or commit failed (maybe no changes). Continuing..."
}

& $git branch -M main

$remoteUrl = "https://github.com/luyandankambule404-lab/mthoko.git"
$remotes = & $git remote 2>$null
if ($remotes -notcontains "origin") {
  & $git remote add origin $remoteUrl
} else {
  & $git remote set-url origin $remoteUrl
}

Write-Host "Pushing to origin main..."
& $git push -u origin main

if ($LASTEXITCODE -ne 0) {
  Write-Host ""
  Write-Host "Push failed. Common fixes:"
  Write-Host "1) Sign in to GitHub in a browser and try again."
  Write-Host "2) Use GitHub Desktop: File -> Add local repository -> choose this folder -> Publish."
  Write-Host "3) Create a Personal Access Token and use it as the password when Git asks."
  exit 1
}

Write-Host "Done. Repo: $remoteUrl"
