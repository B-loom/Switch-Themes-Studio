# Compile Switch Themes Studio : un seul exe (interface + dispositions embarquées).
#   Build\dist\SwitchThemeStudio-<version>\SwitchThemeStudio.exe   version portable
#   Build\dist\SwitchThemeStudio-Setup.exe                          même exe : se comporte en installateur grâce à son nom
# Prérequis : SDK .NET 8+, Node.js.   Usage :  powershell -ExecutionPolicy Bypass -File Build\build.ps1 [-NoTests]
param([switch]$NoTests)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$version = (Get-Content "$root\VERSION" -Raw).Trim()
$out = "$root\Build\dist\SwitchThemeStudio-$version"
if (-not (Test-Path "$root\Assets\icon.ico")) { & "$PSScriptRoot\make-icon.ps1" }
if (-not (Test-Path "$root\Assets\layouts\index.json")) { node "$root\Build\fetch-layouts.mjs"; if ($LASTEXITCODE) { throw 'Téléchargement des dispositions en échec' } }
if (-not $NoTests) { node "$root\Tests\run-tests.mjs"; if ($LASTEXITCODE) { throw 'Tests en échec' } }
if (Test-Path $out) { Remove-Item $out -Recurse -Force }
dotnet publish "$root\Sources\App\SwitchThemeStudio.csproj" -c Release -o $out --nologo -v q
if ($LASTEXITCODE) { throw 'Compilation en échec' }
Remove-Item "$out\*.xml" -ErrorAction SilentlyContinue
Copy-Item "$root\README.md", "$root\README.fr.md", "$root\CHANGELOG.md", "$root\CHANGELOG.fr.md", "$root\LICENSE" $out
Copy-Item "$out\SwitchThemeStudio.exe" "$root\Build\dist\SwitchThemeStudio-Setup.exe" -Force
Write-Host "OK -> $out\SwitchThemeStudio.exe (+ Build\dist\SwitchThemeStudio-Setup.exe)"
