[CmdletBinding()]
param(
    [string]$OutputDirectory,
    [ValidateSet('arm64-v8a,x86_64', 'arm64-v8a', 'x86_64')]
    [string]$Architectures = 'arm64-v8a,x86_64',
    [ValidateRange(0, 2100000000)]
    [int]$VersionCode = 0,
    [switch]$ReuseNativeProject
)

$ErrorActionPreference = 'Stop'
$sourceDirectory = Split-Path -Parent $PSScriptRoot
if (!$OutputDirectory) {
    $OutputDirectory = Join-Path (Split-Path -Parent $sourceDirectory) 'release'
}
$sdkDirectory = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$toolsDirectory = Join-Path $sdkDirectory 'build-tools\37.0.0'
$signer = Join-Path $toolsDirectory 'apksigner.bat'
$aligner = Join-Path $toolsDirectory 'zipalign.exe'
if (!$env:JAVA_HOME -or !(Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin\keytool.exe'))) {
    throw 'Set JAVA_HOME to the installed JDK 17 directory.'
}
$keytool = Join-Path $env:JAVA_HOME 'bin\keytool.exe'
if (!(Test-Path -LiteralPath $signer) -or !(Test-Path -LiteralPath $aligner)) {
    throw 'Install Android SDK Build-Tools 37.0.0.'
}
$env:ANDROID_HOME = $sdkDirectory
$env:NODE_ENV = 'production'
$env:EXPO_NO_TELEMETRY = '1'

$config = (Get-Content -LiteralPath (Join-Path $sourceDirectory 'app.json') -Raw | ConvertFrom-Json).expo
if (!$VersionCode) { $VersionCode = $config.android.versionCode }
$baseName = "Fitness-Tracker-$($config.version)-$VersionCode"
$signingDirectory = Join-Path $env:LOCALAPPDATA 'FitnessTrackerSigning'
$keystore = Join-Path $signingDirectory 'fitness-tracker-release.p12'
$protectedPassword = Join-Path $signingDirectory 'fitness-tracker-release.dpapi'
$aliasName = 'fitness-tracker'
if ((Test-Path -LiteralPath $keystore) -ne (Test-Path -LiteralPath $protectedPassword)) {
    throw 'The release signing files are incomplete. Recover the existing pair before signing an update.'
}

Push-Location $sourceDirectory
try {
    if (!$ReuseNativeProject) {
        $env:NODE_ENV = 'development'
        npm.cmd ci --no-fund
        if ($LASTEXITCODE) { throw 'Dependency installation failed.' }
        npx.cmd expo prebuild --platform android --no-install
        if ($LASTEXITCODE) { throw 'Expo prebuild failed.' }
        $env:NODE_ENV = 'production'
    }

    $androidDirectory = Join-Path $sourceDirectory 'android'
    Push-Location $androidDirectory
    try {
        .\gradlew.bat -I ../windows.gradle :app:assembleRelease "-PreactNativeArchitectures=$Architectures" "-PfitnessVersionCode=$VersionCode" --max-workers=4
        if ($LASTEXITCODE) { throw 'Android build failed.' }
    } finally { Pop-Location }

    if (!(Test-Path -LiteralPath $keystore)) {
        New-Item -ItemType Directory -Path $signingDirectory -Force | Out-Null
        $random = [Security.Cryptography.RandomNumberGenerator]::Create()
        $bytes = New-Object byte[] 36
        try { $random.GetBytes($bytes) } finally { $random.Dispose() }
        $env:FITNESS_SIGNING_SECRET = [Convert]::ToBase64String($bytes)
        $secret = ConvertTo-SecureString $env:FITNESS_SIGNING_SECRET -AsPlainText -Force
        $pendingStore = Join-Path $signingDirectory 'fitness-tracker-release.pending.p12'
        if (Test-Path -LiteralPath $pendingStore) { throw 'A pending signing key exists. Verify it before continuing.' }
        & $keytool -genkeypair -noprompt -storetype PKCS12 -keystore $pendingStore -storepass:env FITNESS_SIGNING_SECRET -alias $aliasName -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Fitness Tracker Android Release'
        if ($LASTEXITCODE) { throw 'Release key could not be generated.' }
        ConvertFrom-SecureString $secret | Set-Content -LiteralPath $protectedPassword -Encoding Ascii
        Move-Item -LiteralPath $pendingStore -Destination $keystore
    } else {
        $secret = (Get-Content -LiteralPath $protectedPassword -Raw).Trim() | ConvertTo-SecureString
        $env:FITNESS_SIGNING_SECRET = [System.Net.NetworkCredential]::new('', $secret).Password
    }

    $stagedApk = Join-Path $androidDirectory 'app\build\outputs\apk\release\app-release.apk'
    & $aligner -c -P 16 4 $stagedApk
    if ($LASTEXITCODE) { throw 'Build failed the 16 KB ZIP alignment check.' }

    $destination = New-Item -ItemType Directory -Path $OutputDirectory -Force
    $finalApk = Join-Path $destination.FullName "$baseName.apk"
    & $signer sign --ks $keystore --ks-key-alias $aliasName --ks-pass env:FITNESS_SIGNING_SECRET --key-pass env:FITNESS_SIGNING_SECRET --v4-signing-enabled false --out $finalApk $stagedApk
    if ($LASTEXITCODE) { throw 'APK signing failed.' }
    $verification = & $signer verify --verbose --print-certs $finalApk
    if ($LASTEXITCODE) { throw 'APK signature verification failed.' }
    $verification | Set-Content -LiteralPath (Join-Path $destination.FullName "$baseName.signature.txt") -Encoding Ascii
    $sha = (Get-FileHash -LiteralPath $finalApk -Algorithm SHA256).Hash.ToLowerInvariant()
    "$sha  $baseName.apk" | Set-Content -LiteralPath (Join-Path $destination.FullName "$baseName.sha256") -Encoding Ascii
    Write-Output "Verified APK $finalApk"
    Write-Output "SHA-256 $sha"
} finally {
    Remove-Item Env:FITNESS_SIGNING_SECRET -ErrorAction SilentlyContinue
    Pop-Location
}
