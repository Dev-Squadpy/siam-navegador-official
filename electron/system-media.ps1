$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime]
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType=WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1
function Wait-Result($operation, [Type]$type) {
  $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation))
  if (!$task.Wait(1800)) { throw 'Timed out' }
  return $task.Result
}
$manager = Wait-Result ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$mediaSession = $manager.GetCurrentSession()
if ($null -eq $mediaSession) { return }
$properties = Wait-Result ($mediaSession.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
if ($null -eq $properties) { return }
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[pscustomobject]@{
  title = [string]$properties.Title
  artist = [string]$properties.Artist
  app = [string]$mediaSession.SourceAppUserModelId
  playing = [string]$mediaSession.GetPlaybackInfo().PlaybackStatus -eq 'Playing'
} | ConvertTo-Json -Compress
