$appDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$electronExe = Join-Path $appDir "node_modules\electron\dist\electron.exe"
$progId = "ExceptionPDF.Document"
$openCmd = "`"$electronExe`" `"$appDir`" `"%1`""

# Register user-level ProgID (no admin required!)
New-Item -Path "HKCU:\Software\Classes\$progId" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId" -Name "(Default)" -Value "PDF Document (Exception PDF)"
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId" -Name "FriendlyTypeName" -Value "Exception PDF"

New-Item -Path "HKCU:\Software\Classes\$progId\DefaultIcon" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId\DefaultIcon" -Name "(Default)" -Value "`"$electronExe`",0"

New-Item -Path "HKCU:\Software\Classes\$progId\shell\open\command" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId\shell\open\command" -Name "(Default)" -Value $openCmd

# Associate as an "Open With" & Default Apps option for .pdf
New-Item -Path "HKCU:\Software\Classes\.pdf\OpenWithProgids" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\.pdf\OpenWithProgids" -Name $progId -Value "" -Type String

New-Item -Path "HKCU:\Software\ExceptionPDF\Capabilities\FileAssociations" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\ExceptionPDF\Capabilities" -Name "ApplicationName" -Value "Exception PDF"
Set-ItemProperty -Path "HKCU:\Software\ExceptionPDF\Capabilities" -Name "ApplicationDescription" -Value "Lightweight PDF Reader & Notebook built for Wacom & studying"
Set-ItemProperty -Path "HKCU:\Software\ExceptionPDF\Capabilities\FileAssociations" -Name ".pdf" -Value $progId

New-Item -Path "HKCU:\Software\RegisteredApplications" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\RegisteredApplications" -Name "Exception PDF" -Value "Software\ExceptionPDF\Capabilities"

Write-Output "REGISTERED Exception PDF as Windows PDF Viewer!"
