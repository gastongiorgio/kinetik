param(
    [Parameter(Mandatory = $true)]
    [string]$Stage,

    [Parameter(Mandatory = $true)]
    [string]$Executable,

    [Parameter(Mandatory = $true)]
    [string[]]$Arguments,

    [Parameter(Mandatory = $true)]
    [string]$Artifact
)

$ErrorActionPreference = "Stop"

$root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$poc = Join-Path $root "poc"
$artifactPath = Join-Path $root $Artifact

if ($Stage -notmatch '^[a-zA-Z0-9_-]+$') {
    throw "Invalid stage identifier."
}

if (Test-Path -LiteralPath $artifactPath) {
    throw "Artifact already exists."
}

$outputs = Join-Path $poc "outputs"
$runId = [Guid]::NewGuid().ToString("N").Substring(0, 8)
$reportDirectory = Join-Path $outputs "performance-$Stage-$runId"

New-Item -ItemType Directory -Path $reportDirectory | Out-Null

$stdoutPath = Join-Path $reportDirectory "stdout.log"
$stderrPath = Join-Path $reportDirectory "stderr.log"
$utf8 = [System.Text.UTF8Encoding]::new($false)

$logicalProcessors = [Environment]::ProcessorCount
$samples = [System.Collections.Generic.List[object]]::new()
$samplingErrors = 0

# Protege los argumentos con espacios, comillas y barras invertidas.
function ConvertTo-NativeArgument([string]$value) {
    $escaped = $value -replace '(\\*)"', '$1$1\"'
    $escaped = $escaped -replace '(\\+)$', '$1$1'

    return '"' + $escaped + '"'
}

$executablePath = (Get-Command $Executable -CommandType Application | Select-Object -First 1).Source

$startInfo = [System.Diagnostics.ProcessStartInfo]::new()

$startInfo.FileName = $executablePath
$startInfo.Arguments = ($Arguments | ForEach-Object {
    ConvertTo-NativeArgument $_
}) -join " "

$startInfo.WorkingDirectory = $poc
$startInfo.UseShellExecute = $false
$startInfo.CreateNoWindow = $true
$startInfo.RedirectStandardOutput = $true
$startInfo.RedirectStandardError = $true
$startInfo.StandardOutputEncoding = $utf8
$startInfo.StandardErrorEncoding = $utf8

$child = [System.Diagnostics.Process]::new()
$child.StartInfo = $startInfo

Write-Host "Kinetik - Performance Measurement"
Write-Host "Stage: $Stage"

$clock = [System.Diagnostics.Stopwatch]::StartNew()

try {
    if (-not $child.Start()) {
        throw "Unable to start measured process."
    }

    # Conserva el acceso al proceso durante su ejecución.
    $processHandle = $child.Handle

    $stdoutTask = $child.StandardOutput.ReadToEndAsync()
    $stderrTask = $child.StandardError.ReadToEndAsync()

    $startedAt = $child.StartTime

    while (-not $child.HasExited) {
        try {
            $processes = @(Get-CimInstance `
                -ClassName Win32_PerfFormattedData_PerfProc_Process `
                -Property IDProcess,CreatingProcessID,PercentProcessorTime,WorkingSetPrivate)

            $treeIds = [System.Collections.Generic.HashSet[int]]::new()

            [void]$treeIds.Add($child.Id)

            # Identifica descendientes directos e indirectos.
            do {
                $previousCount = $treeIds.Count

                foreach ($entry in $processes) {
                    if ($entry.IDProcess -gt 0 -and $treeIds.Contains([int]$entry.CreatingProcessID)) {
                        [void]$treeIds.Add([int]$entry.IDProcess)
                    }
                }
            } while ($treeIds.Count -gt $previousCount)

            $tree = @($processes | Where-Object {
                $treeIds.Contains([int]$_.IDProcess)
            })

            if ($tree.Count -gt 0) {
                $cpu = ($tree | Measure-Object -Property PercentProcessorTime -Sum).Sum
                $memory = ($tree | Measure-Object -Property WorkingSetPrivate -Sum).Sum

                $samples.Add([PSCustomObject]@{
                    elapsedMs = $clock.ElapsedMilliseconds
                    processCount = $tree.Count
                    cpuPercent = [Math]::Round($cpu / $logicalProcessors, 2)
                    privateMemoryMiB = [Math]::Round($memory / 1MB, 2)
                })
            }
        } catch {
            $samplingErrors++
        }

        if ($child.WaitForExit(500)) {
            break
        }
    }

    $child.WaitForExit()
    $clock.Stop()

    $exitCode = $child.ExitCode
    $elapsedMs = ($child.ExitTime - $startedAt).TotalMilliseconds

    $stdout = $stdoutTask.GetAwaiter().GetResult()
    $stderr = $stderrTask.GetAwaiter().GetResult()

    [System.IO.File]::WriteAllText($stdoutPath, $stdout, $utf8)
    [System.IO.File]::WriteAllText($stderrPath, $stderr, $utf8)

    if ($null -eq $exitCode -or $elapsedMs -lt 0) {
        throw "Invalid process completion metrics."
    }
} finally {
    $clock.Stop()
    $child.Dispose()
}

$artifactBytes = $null

if (Test-Path -LiteralPath $artifactPath) {
    $artifactItem = Get-Item -LiteralPath $artifactPath

    if ($artifactItem.PSIsContainer) {
        $artifactBytes = (Get-ChildItem `
            -LiteralPath $artifactPath `
            -Recurse -File |
            Measure-Object -Property Length -Sum).Sum
    } else {
        $artifactBytes = $artifactItem.Length
    }
}

$peakCpu = $null
$averageCpu = $null
$peakMemory = $null
$peakProcesses = $null

if ($samples.Count -gt 0) {
    $peakCpu = ($samples | Measure-Object -Property cpuPercent -Maximum).Maximum

    $averageCpu = [Math]::Round(
        ($samples | Measure-Object -Property cpuPercent -Average).Average,
        2
    )

    $peakMemory = ($samples | Measure-Object -Property privateMemoryMiB -Maximum).Maximum
    $peakProcesses = ($samples | Measure-Object -Property processCount -Maximum).Maximum

    $samples | Export-Csv `
        -LiteralPath (Join-Path $reportDirectory "samples.csv") `
        -NoTypeInformation `
        -Encoding UTF8
}

$report = [ordered]@{
    stage = $Stage
    exitCode = $exitCode
    elapsedMs = [Math]::Round($elapsedMs, 2)
    sampleCount = $samples.Count
    samplingErrors = $samplingErrors
    peakCpuPercent = $peakCpu
    meanSampledCpuPercent = $averageCpu
    peakPrivateMemoryMiB = $peakMemory
    peakProcessCount = $peakProcesses
    artifactBytes = $artifactBytes
    artifactMiB = if ($null -ne $artifactBytes) {
        [Math]::Round($artifactBytes / 1MB, 2)
    } else {
        $null
    }
}

$json = $report | ConvertTo-Json -Depth 5

[System.IO.File]::WriteAllText(
    (Join-Path $reportDirectory "report.json"),
    $json,
    $utf8
)

Write-Output $json

Write-Host "Report: poc/outputs/performance-$Stage-$runId/report.json"

if ($exitCode -ne 0) {
    Get-Content -LiteralPath $stderrPath -Encoding UTF8
    throw "Measured stage failed."
}

if ($null -eq $artifactBytes) {
    throw "Expected artifact was not generated."
}

if ($samples.Count -eq 0) {
    Write-Warning "No resource samples were captured."
}