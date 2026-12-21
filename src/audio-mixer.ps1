Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Runtime.WindowsRuntime

$code = @"
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public class WinAudioSession {
    public int ProcessId { get; set; }
    public string Name { get; set; }
    public string ExePath { get; set; }
    public float Volume { get; set; }
    public bool Muted { get; set; }
    public int State { get; set; }
}

[Guid("BCDE0395-E52F-467C-8E3D-C4579291692E"), ComImport]
class MMDeviceEnumerator { }

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
    int EnumAudioEndpoints(int dataFlow, int dwStateMask, out IntPtr ppDevices);
    int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppEndpoint);
}

[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
    int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
}

[Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionManager2 {
    int GetAudioSessionControl(IntPtr AudioSessionGuid, uint StreamFlags, out IntPtr SessionControl);
    int GetSimpleAudioVolume(IntPtr AudioSessionGuid, uint StreamFlags, out IntPtr AudioVolume);
    int GetSessionEnumerator(out IAudioSessionEnumerator SessionEnum);
}

[Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionEnumerator {
    int GetCount(out int SessionCount);
    int GetSession(int SessionCount, out IAudioSessionControl Session);
}

[Guid("F4B1A599-7266-4319-A8CA-E70ACB11E8CD"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionControl {
    int GetState(out int pRetVal);
}

[Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionControl2 {
    int GetState(out int pRetVal);
    int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
    int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string Value, ref Guid EventContext);
    int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
    int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string Value, ref Guid EventContext);
    int GetGroupingParam(out Guid pRetVal);
    int SetGroupingParam(ref Guid Override, ref Guid EventContext);
    int RegisterAudioSessionNotification(IntPtr NewNotifications);
    int UnregisterAudioSessionNotification(IntPtr NewNotifications);
    int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
    int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
    int GetProcessId(out uint pRetVal);
    int IsSystemSoundsSession();
    int SetDuckingPreference(bool optOut);
}

[Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface ISimpleAudioVolume {
    int SetMasterVolume(float fLevel, ref Guid EventContext);
    int GetMasterVolume(out float pfLevel);
    int SetMute(bool bMute, ref Guid EventContext);
    int GetMute(out bool pbMute);
}

public static class AudioMixerHelper {
    private static readonly Dictionary<string, string> IconCache = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

    private static IAudioSessionEnumerator GetEnumerator() {
        var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
        IMMDevice speakers;
        enumerator.GetDefaultAudioEndpoint(0, 1, out speakers);
        object o;
        Guid iid = typeof(IAudioSessionManager2).GUID;
        speakers.Activate(ref iid, 1, IntPtr.Zero, out o);
        var mgr = (IAudioSessionManager2)o;
        IAudioSessionEnumerator sessionEnum;
        mgr.GetSessionEnumerator(out sessionEnum);
        return sessionEnum;
    }

    public static string GetIconDataUrl(string exePath) {
        if (string.IsNullOrEmpty(exePath)) return "";
        lock (IconCache) {
            if (IconCache.ContainsKey(exePath)) return IconCache[exePath];
        }
        try {
            if (!File.Exists(exePath)) return "";
            using (Icon ico = Icon.ExtractAssociatedIcon(exePath)) {
                if (ico == null) return "";
                using (Bitmap bmp = ico.ToBitmap())
                using (MemoryStream ms = new MemoryStream()) {
                    bmp.Save(ms, ImageFormat.Png);
                    string data = "data:image/png;base64," + Convert.ToBase64String(ms.ToArray());
                    lock (IconCache) { IconCache[exePath] = data; }
                    return data;
                }
            }
        } catch {
            return "";
        }
    }

    public static List<WinAudioSession> ListSessions() {
        var list = new List<WinAudioSession>();
        var sessionEnum = GetEnumerator();
        int count;
        sessionEnum.GetCount(out count);
        var seen = new HashSet<int>();
        for (int i = 0; i < count; i++) {
            IAudioSessionControl ctl;
            sessionEnum.GetSession(i, out ctl);
            var ctl2 = ctl as IAudioSessionControl2;
            var vol = ctl as ISimpleAudioVolume;
            if (ctl2 == null || vol == null) continue;
            uint pid = 0;
            ctl2.GetProcessId(out pid);
            if (pid == 0 || seen.Contains((int)pid)) continue;
            int state = 0;
            ctl2.GetState(out state);
            float level = 1.0f;
            bool muted = false;
            vol.GetMasterVolume(out level);
            vol.GetMute(out muted);
            string procName = "App";
            string exePath = "";
            try {
                var p = Process.GetProcessById((int)pid);
                procName = p.ProcessName;
                try { exePath = p.MainModule.FileName; } catch { }
            } catch { continue; }
            seen.Add((int)pid);
            list.Add(new WinAudioSession {
                ProcessId = (int)pid,
                Name = procName,
                ExePath = exePath,
                Volume = level,
                Muted = muted,
                State = state
            });
        }
        return list;
    }

    public static bool SetVolume(int targetPid, float level) {
        var sessionEnum = GetEnumerator();
        int count;
        sessionEnum.GetCount(out count);
        bool ok = false;
        Guid empty = Guid.Empty;
        for (int i = 0; i < count; i++) {
            IAudioSessionControl ctl;
            sessionEnum.GetSession(i, out ctl);
            var ctl2 = ctl as IAudioSessionControl2;
            var vol = ctl as ISimpleAudioVolume;
            if (ctl2 == null || vol == null) continue;
            uint pid = 0;
            ctl2.GetProcessId(out pid);
            if ((int)pid == targetPid) {
                vol.SetMasterVolume(Math.Max(0f, Math.Min(1f, level)), ref empty);
                ok = true;
            }
        }
        return ok;
    }

    public static bool SetMute(int targetPid, bool mute) {
        var sessionEnum = GetEnumerator();
        int count;
        sessionEnum.GetCount(out count);
        bool ok = false;
        Guid empty = Guid.Empty;
        for (int i = 0; i < count; i++) {
            IAudioSessionControl ctl;
            sessionEnum.GetSession(i, out ctl);
            var ctl2 = ctl as IAudioSessionControl2;
            var vol = ctl as ISimpleAudioVolume;
            if (ctl2 == null || vol == null) continue;
            uint pid = 0;
            ctl2.GetProcessId(out pid);
            if ((int)pid == targetPid) {
                vol.SetMute(mute, ref empty);
                ok = true;
            }
        }
        return ok;
    }
}
"@

Add-Type -TypeDefinition $code -Language CSharp -ReferencedAssemblies System.Drawing

# WinRT Async Await Helper for GSMTC
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function Await-WinRT($op, $resultType) {
    $task = $asTaskGeneric.MakeGenericMethod($resultType).Invoke($null, @($op))
    $task.Wait(1500) | Out-Null
    if ($task.IsCompleted -and -not $task.IsFaulted) { return $task.Result }
    return $null
}

$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime]
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType=WindowsRuntime]
$null = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType=WindowsRuntime]

function Get-MediaSession {
    try {
        $mgr = Await-WinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
        if (-not $mgr) { return $null }
        $s = $mgr.GetCurrentSession()
        if (-not $s) {
            $all = $mgr.GetSessions()
            if ($all -and $all.Count -gt 0) { $s = $all[0] }
        }
        return $s
    } catch { return $null }
}

$lastThumbKey = ""
$lastThumbData = ""

function Get-NowPlaying {
    try {
        $s = Get-MediaSession
        if (-not $s) { return $null }
        $props = Await-WinRT ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
        $pb = $s.GetPlaybackInfo()
        $tl = $s.GetTimelineProperties()
        $title = if ($props) { $props.Title } else { "" }
        $artist = if ($props) { $props.Artist } else { "" }
        $appId = $s.SourceAppUserModelId
        $status = if ($pb) { [string]$pb.PlaybackStatus } else { "Unknown" }
        $pos = if ($tl) { [math]::Max(0, $tl.Position.TotalSeconds) } else { 0 }
        $end = if ($tl) { [math]::Max(0, $tl.EndTime.TotalSeconds) } else { 0 }

        $thumbKey = "$appId|$title|$artist"
        $thumbData = ""
        if ($thumbKey -eq $script:lastThumbKey -and $script:lastThumbData) {
            $thumbData = $script:lastThumbData
        } elseif ($props -and $props.Thumbnail) {
            try {
                $stream = Await-WinRT ($props.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
                if ($stream -and $stream.Size -gt 0 -and $stream.Size -lt 2000000) {
                    $netStream = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream)
                    $ms = New-Object System.IO.MemoryStream
                    $netStream.CopyTo($ms)
                    $thumbData = "data:image/png;base64," + [Convert]::ToBase64String($ms.ToArray())
                    $ms.Dispose()
                    $netStream.Dispose()
                    $script:lastThumbKey = $thumbKey
                    $script:lastThumbData = $thumbData
                }
            } catch { }
        }

        return @{
            title = $title
            artist = $artist
            appId = $appId
            status = $status
            position = [math]::Round($pos, 1)
            duration = [math]::Round($end, 1)
            thumbnail = $thumbData
        }
    } catch { return $null }
}

function Invoke-MediaAction($cmd, $seekSec) {
    $s = Get-MediaSession
    if (-not $s) { return $false }
    try {
        if ($cmd -eq "toggle") { $null = Await-WinRT ($s.TryTogglePlayPauseAsync()) ([bool]); return $true }
        if ($cmd -eq "next")   { $null = Await-WinRT ($s.TrySkipNextAsync()) ([bool]); return $true }
        if ($cmd -eq "prev")   { $null = Await-WinRT ($s.TrySkipPreviousAsync()) ([bool]); return $true }
        if ($cmd -eq "seek")   {
            $ticks = [long]([double]$seekSec * 10000000)
            $null = Await-WinRT ($s.TryChangePlaybackPositionAsync($ticks)) ([bool])
            return $true
        }
    } catch { return $false }
    return $false
}

# Signal ready to Node parent
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::WriteLine("READY")

# Persistent JSON-line IPC loop
while ($true) {
    $line = [Console]::ReadLine()
    if ($null -eq $line) { break }
    $line = $line.Trim()
    if (-not $line) { continue }
    try {
        $req = $line | ConvertFrom-Json
        $id = $req.id
        $action = $req.action
        $result = $null

        if ($action -eq "list") {
            $sessions = [AudioMixerHelper]::ListSessions() | ForEach-Object {
                @{
                    ProcessId = $_.ProcessId
                    Name = $_.Name
                    Icon = [AudioMixerHelper]::GetIconDataUrl($_.ExePath)
                    Volume = $_.Volume
                    Muted = $_.Muted
                    State = $_.State
                }
            }
            $result = @{
                sessions = @($sessions)
                nowPlaying = (Get-NowPlaying)
            }
        } elseif ($action -eq "volume") {
            [AudioMixerHelper]::SetVolume([int]$req.pid, [float]$req.volume) | Out-Null
            $result = $true
        } elseif ($action -eq "mute") {
            [AudioMixerHelper]::SetMute([int]$req.pid, [bool]$req.muted) | Out-Null
            $result = $true
        } elseif ($action -eq "media") {
            $result = (Invoke-MediaAction $req.cmd $req.position)
        }

        $resp = @{ id = $id; ok = $true; result = $result } | ConvertTo-Json -Depth 5 -Compress
        [Console]::WriteLine($resp)
    } catch {
        $errResp = @{ id = 0; ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress
        [Console]::WriteLine($errResp)
    }
}
