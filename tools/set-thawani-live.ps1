<#
  Puts Nooma's LIVE Thawani keys into Supabase secrets, without the keys ever
  appearing on screen, in a file, in the shell history or in this repository.

  Run it in PowerShell from anywhere:
      powershell -ExecutionPolicy Bypass -File C:\dev\nooma\tools\set-thawani-live.ps1
  Only check which mode the payments are in (test or live), changing nothing:
      powershell -ExecutionPolicy Bypass -File C:\dev\nooma\tools\set-thawani-live.ps1 -Status

  What it does:
    1. Asks for the Secret Key, the Publishable Key and the Webhook Secret from
       the Thawani merchant portal. Typing is hidden.
    2. Refuses empty keys, keys with spaces, and the UAT test keys that are set now.
    3. Sets THAWANI_BASE=https://checkout.thawani.om and the three keys in one go.
    4. Reads the secrets back (Supabase shows only fingerprints) and checks each one.
  It does NOT turn the card button on: that is `payments.card` in src/config/site.ts.
#>
param([switch]$Status)

$ErrorActionPreference = 'Stop'
$ref = 'bdubfxmxncvrgqzxyvkx'
$liveBase = 'https://checkout.thawani.om'
$testBase = 'https://uatcheckout.thawani.om'

Set-Location (Split-Path $PSScriptRoot -Parent)
$env:SUPABASE_TELEMETRY_DISABLED = '1'   # no usage data to Supabase
$env:DO_NOT_TRACK = '1'
$env:SUPABASE_NO_UPDATE_NOTIFIER = '1'
$npx = if (Get-Command npx.cmd -ErrorAction SilentlyContinue) { 'npx.cmd' } else { 'npx' }
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }

# Runs the Supabase CLI. Its warnings go to stderr, which Windows PowerShell would
# otherwise turn into errors; the exit code is what is checked.
function Invoke-Supabase {
  $old = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try { & $npx --yes supabase@3.5.0 @args 2>$null }
  finally { $ErrorActionPreference = $old }
}

function Get-Fingerprint([string]$text) {
  $sha = [Security.Cryptography.SHA256]::Create()
  -join ($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($text)) | ForEach-Object { $_.ToString('x2') })
}

function Get-Secrets {
  $out = Invoke-Supabase secrets list --remote=$ref -o json
  if ($LASTEXITCODE -ne 0) { throw 'ما قدرت أقرأ الأسرار من Supabase. تأكد إنك مسجّل دخول: npx.cmd supabase login' }
  $data = ConvertFrom-Json ($out | Out-String)
  if ($data -isnot [array] -and $data.PSObject.Properties['secrets']) { $data = $data.secrets }
  $map = @{}
  foreach ($s in @($data)) { if ($s.name) { $map[$s.name] = $s.value } }
  return $map
}

function Read-Key([string]$label) {
  $secure = Read-Host -AsSecureString $label
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { return ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)).Trim() }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

Write-Host ''
Write-Host 'أقرأ إعدادات ثواني الحالية من Supabase...'
$before = Get-Secrets
$mode = if ($before['THAWANI_BASE'] -eq (Get-Fingerprint $liveBase)) { 'حقيقي' }
        elseif ($before['THAWANI_BASE'] -eq (Get-Fingerprint $testBase)) { 'تجربة' }
        else { 'غير معروف' }
Write-Host "الوضع الحالي للدفع: $mode"
foreach ($n in 'THAWANI_SECRET_KEY', 'THAWANI_PUBLISHABLE_KEY', 'THAWANI_WEBHOOK_SECRET', 'SITE_URL') {
  $state = if ($before.ContainsKey($n)) { 'موجود' } else { 'ناقص' }
  Write-Host ("  {0}: {1}" -f $n, $state)
}
if ($Status) { exit 0 }

Write-Host ''
Write-Host 'الصق كل مفتاح من لوحة تاجر ثواني واضغط Enter. الكتابة ما تظهر على الشاشة، وهذا طبيعي.'
$secretKey  = Read-Key 'Secret Key'
$publicKey  = Read-Key 'Publishable Key'
$hookSecret = Read-Key 'Webhook Secret'

try {
  $problems = @()
  foreach ($k in @(@('Secret Key', $secretKey, 'THAWANI_SECRET_KEY'),
                   @('Publishable Key', $publicKey, 'THAWANI_PUBLISHABLE_KEY'),
                   @('Webhook Secret', $hookSecret, 'THAWANI_WEBHOOK_SECRET'))) {
    $label, $value, $name = $k
    if ($value.Length -lt 16) { $problems += "$label قصير أو فاضي." }
    elseif ($value -match '\s') { $problems += "$label فيه مسافة. انسخه مرة ثانية بدون مسافات." }
    elseif ($before[$name] -and $before[$name] -eq (Get-Fingerprint $value) -and $name -ne 'THAWANI_WEBHOOK_SECRET') {
      $problems += "$label هو نفس مفتاح التجربة الموجود الحين. خذ المفتاح الحقيقي (Live) من لوحة ثواني."
    }
  }
  if ($secretKey -and $secretKey -eq $publicKey) { $problems += 'الـ Secret Key والـ Publishable Key نفس الشي. تأكد إنك نسخت كل واحد من مكانه.' }
  if ($problems.Count) {
    Write-Host ''
    $problems | ForEach-Object { Write-Host "✗ $_" -ForegroundColor Red }
    Write-Host 'ما تغيّر أي شي. شغّل السكربت مرة ثانية بعد ما تصلّح المفاتيح.'
    exit 1
  }

  Write-Host ''
  Write-Host 'بحط في Supabase:'
  Write-Host "  THAWANI_BASE = $liveBase   (الدفع الحقيقي)"
  Write-Host ("  THAWANI_SECRET_KEY      ({0} حرف)" -f $secretKey.Length)
  Write-Host ("  THAWANI_PUBLISHABLE_KEY ({0} حرف)" -f $publicKey.Length)
  Write-Host ("  THAWANI_WEBHOOK_SECRET  ({0} حرف)" -f $hookSecret.Length)
  $answer = Read-Host 'اكتب نعم عشان أكمل'
  if ($answer.Trim() -notin @('نعم', 'yes', 'y')) { Write-Host 'وقفت، وما تغيّر أي شي.'; exit 1 }

  Invoke-Supabase secrets set --remote=$ref `
    "THAWANI_BASE=$liveBase" "THAWANI_SECRET_KEY=$secretKey" `
    "THAWANI_PUBLISHABLE_KEY=$publicKey" "THAWANI_WEBHOOK_SECRET=$hookSecret" *> $null
  if ($LASTEXITCODE -ne 0) { throw 'Supabase رفض الحفظ. ما تأكدنا إن شي تغيّر: شغّل السكربت مع -Status وشوف.' }

  $after = Get-Secrets
  $checks = @(
    @('THAWANI_BASE', $liveBase), @('THAWANI_SECRET_KEY', $secretKey),
    @('THAWANI_PUBLISHABLE_KEY', $publicKey), @('THAWANI_WEBHOOK_SECRET', $hookSecret))
  $allOk = $true
  Write-Host ''
  foreach ($c in $checks) {
    $ok = $after[$c[0]] -eq (Get-Fingerprint $c[1])
    if (-not $ok) { $allOk = $false }
    $mark = if ($ok) { '✓' } else { '✗' }
    Write-Host ("$mark {0}" -f $c[0]) -ForegroundColor ($(if ($ok) { 'Green' } else { 'Red' }))
  }
  Write-Host ''
  if ($allOk) {
    Write-Host 'تمام: الدفع في Supabase الحين على ثواني الحقيقي. قل لـ Claude «خلصت» عشان يرجّع زر البطاقة ونسوي تجربة دفع صغيرة.' -ForegroundColor Green
  } else {
    Write-Host 'فيه سر ما انحفظ صح. شغّل السكربت مرة ثانية.' -ForegroundColor Red
    exit 1
  }
}
finally {
  # Drop the keys from this PowerShell session.
  Remove-Variable secretKey, publicKey, hookSecret -ErrorAction SilentlyContinue
  [GC]::Collect()
}
