param(
  [Parameter(Mandatory=$true)][string]$InputPath,
  [Parameter(Mandatory=$true)][string]$OutputPath
)

$ErrorActionPreference = "Stop"
$word = $null
$doc = $null

try {
  $word = New-Object -ComObject Word.Application
  $word.Visible = $false
  $word.DisplayAlerts = 0
  $resolvedIn = (Resolve-Path -LiteralPath $InputPath).Path
  $doc = $word.Documents.Open($resolvedIn, $false, $true)
  # 17 = wdFormatPDF
  $doc.SaveAs([ref]$OutputPath, [ref]17)
  Write-Output "OK"
} catch {
  Write-Error $_.Exception.Message
  exit 1
} finally {
  if ($doc -ne $null) {
    try { $doc.Close($false) } catch {}
    try { [System.Runtime.Interopservices.Marshal]::ReleaseComObject($doc) | Out-Null } catch {}
  }
  if ($word -ne $null) {
    try { $word.Quit($false) } catch {}
    try { [System.Runtime.Interopservices.Marshal]::ReleaseComObject($word) | Out-Null } catch {}
  }
  [GC]::Collect()
  [GC]::WaitForPendingFinalizers()
}
