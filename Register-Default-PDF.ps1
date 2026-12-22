$appDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$electronExe = Join-Path $appDir "node_modules\electron\dist\electron.exe"
$iconPath = Join-Path $appDir "src\assets\icon\icon.ico"
$defaultIconVal = if (Test-Path $iconPath) { "`"$iconPath`",0" } else { "`"$electronExe`",0" }
$progId = "ExceptionPDF.Document"
$openCmd = "`"$electronExe`" `"$appDir`" `"%1`""

# Register user-level ProgID (no admin required!)
New-Item -Path "HKCU:\Software\Classes\$progId" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId" -Name "(Default)" -Value "PDF Document (Exception PDF)"
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId" -Name "FriendlyTypeName" -Value "Exception PDF"

New-Item -Path "HKCU:\Software\Classes\$progId\Application" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId\Application" -Name "ApplicationName" -Value "Exception PDF"
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId\Application" -Name "ApplicationCompany" -Value "Exception PDF"
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId\Application" -Name "ApplicationIcon" -Value $defaultIconVal
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId\Application" -Name "ApplicationDescription" -Value "Lightweight PDF Reader & Notebook built for Wacom & studying"

New-Item -Path "HKCU:\Software\Classes\$progId\DefaultIcon" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId\DefaultIcon" -Name "(Default)" -Value $defaultIconVal

New-Item -Path "HKCU:\Software\Classes\$progId\shell\open\command" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId\shell\open\command" -Name "(Default)" -Value $openCmd

# Override Electron's default display name & icon in Windows "Default apps", "Open with" & File Explorer
$appExeKey = "HKCU:\Software\Classes\Applications\electron.exe"
New-Item -Path "$appExeKey\DefaultIcon" -Force | Out-Null
New-Item -Path "$appExeKey\shell\open\command" -Force | Out-Null
Set-ItemProperty -Path $appExeKey -Name "FriendlyAppName" -Value "Exception PDF"
Set-ItemProperty -Path "$appExeKey\DefaultIcon" -Name "(Default)" -Value $defaultIconVal
Set-ItemProperty -Path "$appExeKey\shell\open\command" -Name "(Default)" -Value $openCmd

# Update Windows MuiCache so it shows "Exception PDF" instead of "Electron"
$muiCache = "HKCU:\Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\MuiCache"
New-Item -Path $muiCache -Force | Out-Null
Set-ItemProperty -Path $muiCache -Name "$electronExe.FriendlyAppName" -Value "Exception PDF"
Set-ItemProperty -Path $muiCache -Name "$electronExe.ApplicationCompany" -Value "Exception PDF"

# Associate as an "Open With" & Default Apps option for .pdf (and optional "Open With" for Word docs)
New-Item -Path "HKCU:\Software\Classes\.pdf\OpenWithProgids" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\.pdf\OpenWithProgids" -Name $progId -Value "" -Type String
New-Item -Path "HKCU:\Software\Classes\.docx\OpenWithProgids" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\.docx\OpenWithProgids" -Name $progId -Value "" -Type String
New-Item -Path "HKCU:\Software\Classes\.doc\OpenWithProgids" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\.doc\OpenWithProgids" -Name $progId -Value "" -Type String

New-Item -Path "HKCU:\Software\ExceptionPDF\Capabilities\FileAssociations" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\ExceptionPDF\Capabilities" -Name "ApplicationName" -Value "Exception PDF"
Set-ItemProperty -Path "HKCU:\Software\ExceptionPDF\Capabilities" -Name "ApplicationDescription" -Value "Lightweight PDF Reader & Notebook built for Wacom & studying"
Set-ItemProperty -Path "HKCU:\Software\ExceptionPDF\Capabilities\FileAssociations" -Name ".pdf" -Value $progId

New-Item -Path "HKCU:\Software\RegisteredApplications" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\RegisteredApplications" -Name "Exception PDF" -Value "Software\ExceptionPDF\Capabilities"

# Clean up any old legacy registrations
Remove-Item -Path "HKCU:\Software\Classes\AhmedPDF.Document", "HKCU:\Software\Classes\InkPDF.Document" -Recurse -ErrorAction SilentlyContinue
Remove-Item -Path "HKCU:\Software\AhmedPDF", "HKCU:\Software\InkPDF" -Recurse -ErrorAction SilentlyContinue
Remove-ItemProperty -Path "HKCU:\Software\Classes\.pdf\OpenWithProgids" -Name "AhmedPDF.Document", "InkPDF.Document" -ErrorAction SilentlyContinue
Remove-ItemProperty -Path "HKCU:\Software\RegisteredApplications" -Name "AhmedPDF", "InkPDF Reader" -ErrorAction SilentlyContinue

# Notify Windows Shell to refresh file association icons immediately
try {
  Add-Type -TypeDefinition @"
    using System;
    using System.Runtime.InteropServices;
    public class ShellRefresh {
      [DllImport("shell32.dll")]
      public static extern void SHChangeNotify(int wEventId, int uFlags, IntPtr dwItem1, IntPtr dwItem2);
    }
"@ -ErrorAction SilentlyContinue
  [ShellRefresh]::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero)
} catch {}
try { Start-Process -FilePath "ie4uinit.exe" -ArgumentList "-show" -WindowStyle Hidden -ErrorAction SilentlyContinue } catch {}

Write-Output "REGISTERED Exception PDF as Windows PDF Viewer!"
