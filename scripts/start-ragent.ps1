[CmdletBinding()]
param(
    [ValidateSet('agent', 'workflow')]
    [string] $Engine = 'agent',
    [switch] $SkipMiddleware
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root '.env'
$rag = Join-Path $root 'ragent-server'
$java = (Get-Command java.exe).Source
$mcpJar = 'target/mcp-server-0.0.1-SNAPSHOT.jar'
$agentJar = 'target/bootstrap-0.0.1-SNAPSHOT.jar'

if (!(Test-Path -LiteralPath $envFile)) {
    throw '请先从 .env.example 创建根目录的 .env。'
}
foreach ($jar in @("mcp-server/$mcpJar", "bootstrap/$agentJar")) {
    if (!(Test-Path -LiteralPath (Join-Path $rag $jar))) {
        throw '请先运行 ragent-server/mvnw.cmd -f ragent-server/pom.xml -pl bootstrap,mcp-server -am -DskipTests package。'
    }
}

Get-Content -LiteralPath $envFile | ForEach-Object {
    if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$') {
        $key, $value = $Matches[1], $Matches[2]
        if ($value -and $null -eq [Environment]::GetEnvironmentVariable($key, 'Process')) {
            if ($value -match '^([''"])(.*)\1$') { $value = $Matches[2] }
            [Environment]::SetEnvironmentVariable($key, $value, 'Process')
        }
    }
}

if ($env:EMALL_MCP_ENABLED -eq 'true') {
    if ([Text.Encoding]::UTF8.GetByteCount([string]$env:EMALL_MCP_SECRET) -lt 32) {
        throw '启用商城 MCP 需要配置至少 32 字节的 EMALL_MCP_SECRET。'
    }
    $mallEnv = Join-Path $root 'mall-backend/.env'
    if (Test-Path -LiteralPath $mallEnv) {
        $mallSecret = Get-Content -LiteralPath $mallEnv | ForEach-Object {
            if ($_ -match '^\s*EMALL_MCP_SECRET\s*=\s*(.*?)\s*$') { $Matches[1].Trim('"', "'") }
        } | Select-Object -Last 1
        if ($mallSecret -cne $env:EMALL_MCP_SECRET) {
            Write-Warning '商城后端 .env 的 EMALL_MCP_SECRET 缺失或与 Agent 不一致。请核对后端实际环境变量，否则地址、试算和写操作会被拒绝。'
        }
    }
}

function Test-LocalPort([int] $Port) {
    $client = [Net.Sockets.TcpClient]::new()
    try {
        $client.Connect('127.0.0.1', $Port)
        return $true
    } catch [Net.Sockets.SocketException] {
        return $false
    } finally {
        $client.Dispose()
    }
}

function Start-RagentProcess([string] $Module, [string] $Jar, [int] $Port, [string[]] $Options = @()) {
    $out = Join-Path $logDir "$Module.log"
    $err = Join-Path $logDir "$Module.err.log"
    $javaArguments = @('-Dfile.encoding=UTF-8', '-Duser.timezone=Asia/Shanghai', '-jar', $Jar) + $Options
    $process = Start-Process -FilePath $java -ArgumentList $javaArguments -WindowStyle Hidden -PassThru `
        -WorkingDirectory (Join-Path $rag $Module) -RedirectStandardOutput $out -RedirectStandardError $err
    $deadline = [DateTime]::UtcNow.AddSeconds(60)
    while ([DateTime]::UtcNow -lt $deadline) {
        if ($process.HasExited) { throw "$Module 启动失败。日志 $out 和 $err" }
        if (Test-LocalPort $Port) {
            Write-Host "$Module PID $($process.Id) 端口 $Port。日志 $out"
            return
        }
        Start-Sleep -Milliseconds 500
    }
    throw "$Module 在 60 秒内未监听 $Port，进程 PID $($process.Id)。日志 $out 和 $err"
}

foreach ($port in @(9099, 9090, 5175)) {
    if (Test-LocalPort $port) { throw "端口 $port 已有进程监听，请先关闭旧 RAgent 实例。" }
}
if (!(Test-Path -LiteralPath (Join-Path $root 'ragent-frontend/node_modules'))) {
    npm.cmd --prefix (Join-Path $root 'ragent-frontend') ci
    if ($LASTEXITCODE -ne 0) { throw 'Vue 依赖安装失败。' }
}
if (!$SkipMiddleware) {
    docker compose --env-file $envFile -f (Join-Path $rag 'compose.yaml') up -d --wait
    if ($LASTEXITCODE -ne 0) { throw 'RAgent 中间件启动失败。' }
}

$logDir = Join-Path $root 'test-results/ragent-local'
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
Start-RagentProcess -Module 'mcp-server' -Jar $mcpJar -Port 9099
Start-RagentProcess -Module 'bootstrap' -Jar $agentJar -Port 9090 -Options @("--ragent.engine.type=$Engine")
Start-Process -FilePath (Get-Command npm.cmd).Source -ArgumentList @('run', 'dev') -WindowStyle Hidden `
    -WorkingDirectory (Join-Path $root 'ragent-frontend') -RedirectStandardOutput (Join-Path $logDir 'vue.log') `
    -RedirectStandardError (Join-Path $logDir 'vue.err.log')
Write-Host "RAgent $Engine 前端 http://127.0.0.1:5175/chat"
