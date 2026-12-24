# The whole build: pages, menus and ZIPs, their checks in Chromium, then the RPMs built and tested
# by build/rpm.sh and shown in Plasma by build/desktop.sh inside offline podman containers in WSL.
#   build.ps1                      ZIPs of all scenes and one common RPM
#   build.ps1 -Scene cave          standalone: ZIP and RPM of this scene only
#   build.ps1 -Scene cave,tlou     the same for several scenes, each with its own RPM
#   build.ps1 -Target windows      ZIPs only; mos12 or mos13: ZIPs and the RPM for one system
param(
    [string[]]$Scene = @('all'),
    [ValidateSet('all','windows','mos12','mos13')][string]$Target = 'all',
    [string]$Distro = 'dno-build',
    # Tags mos12 and mos13.
    [string]$Image = 'localhost/live-wallpapers-build'
)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$linuxRoot = '/mnt/' + $projectRoot.Substring(0, 1).ToLowerInvariant() + $projectRoot.Substring(2).Replace('\', '/')
# "powershell -File" passes a list as one string.
$scenes = @($Scene | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
if ($scenes -contains 'all') { $scenes = @() }
$targets = switch ($Target) { 'all' { 'mos12', 'mos13' } 'windows' { @() } default { , $Target } }
$targets = @($targets)
Push-Location $projectRoot
try {
    # Lines "package scene...".
    $packages = @(& node build/scenes.cjs @scenes)
    if ($LASTEXITCODE -ne 0) { throw 'Unknown scene.' }
    & node build/build.cjs @scenes
    if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
    & node build/verify.cjs @scenes
    if ($LASTEXITCODE -ne 0) { throw 'Verification failed.' }
    foreach ($system in $targets) {
        & wsl.exe -d $Distro -u root --exec podman image exists "${Image}:$system"
        if ($LASTEXITCODE -ne 0) {
            # The first run downloads the system with Plasma and Qt WebEngine.
            & wsl.exe -d $Distro -u root --exec podman build -t "${Image}:$system" -f "$linuxRoot/build/Containerfile.$system" "$linuxRoot/build"
            if ($LASTEXITCODE -ne 0) { throw "Builder image for $system failed." }
        }
        foreach ($line in $packages) {
            $package = ($line -split ' ')[0]
            # Always a list: a single name would be passed letter by letter.
            $contents = @($line -split ' ' | Select-Object -Skip 1)
            foreach ($step in 'rpm', 'desktop') {
                & wsl.exe -d $Distro -u root --exec podman run --rm --network none --entrypoint /bin/sh `
                    --mount "type=bind,source=$linuxRoot,destination=/work" "${Image}:$system" "/work/build/$step.sh" $system $package @contents
                if ($LASTEXITCODE -ne 0) { throw "Step $step of $package for $system failed." }
            }
        }
    }
    Get-ChildItem -LiteralPath (Join-Path $projectRoot 'dist') -File | Select-Object Name, Length
} finally {
    Pop-Location
}
