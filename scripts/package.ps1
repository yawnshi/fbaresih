$ErrorActionPreference = 'Stop'

$RootDir = Split-Path -Parent $PSScriptRoot
$ManifestPath = Join-Path $RootDir 'manifest.json'
$Manifest = Get-Content -Raw -Path $ManifestPath | ConvertFrom-Json
$Version = $Manifest.version

$DistDir = Join-Path $RootDir 'dist'
$StageDir = Join-Path $DistDir 'stage'
$ZipPath = Join-Path $DistDir "fbaresih-v$Version.zip"

if (Test-Path $StageDir) {
    Remove-Item -Recurse -Force $StageDir
}
if (Test-Path $ZipPath) {
    Remove-Item -Force $ZipPath
}

New-Item -ItemType Directory -Force -Path $StageDir | Out-Null

$IncludeItems = @('manifest.json', '_locales', 'icons', 'src')
foreach ($item in $IncludeItems) {
    $srcPath = Join-Path $RootDir $item
    if (-not (Test-Path $srcPath)) {
        throw "Required runtime path missing: $srcPath"
    }
    Copy-Item -Recurse -Force -Path $srcPath -Destination $StageDir
}

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$Archive = [System.IO.Compression.ZipFile]::Open($ZipPath, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    $StagePrefix = $StageDir.TrimEnd('\', '/') + [System.IO.Path]::DirectorySeparatorChar
    $Files = Get-ChildItem -Path $StageDir -Recurse -File | Sort-Object FullName
    foreach ($file in $Files) {
        $relPath = $file.FullName.Substring($StagePrefix.Length) -replace '\\', '/'
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $Archive,
            $file.FullName,
            $relPath,
            [System.IO.Compression.CompressionLevel]::Optimal
        ) | Out-Null
    }
} finally {
    $Archive.Dispose()
}

Remove-Item -Recurse -Force $StageDir

Write-Output "Created package: $ZipPath"
$Archive = [System.IO.Compression.ZipFile]::OpenRead($ZipPath)
try {
    foreach ($entry in $Archive.Entries) {
        Write-Output "  $($entry.FullName) ($($entry.Length) bytes)"
    }
} finally {
    $Archive.Dispose()
}
