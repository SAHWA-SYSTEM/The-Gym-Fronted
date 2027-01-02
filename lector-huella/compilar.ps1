# Compila SAHWA Lector con el compilador que trae Windows y deja el zip que descarga la página.
# El programa principal es de 64 bits y lleva dentro el de 32, por si el lector solo instaló su biblioteca de 32.
$ErrorActionPreference = 'Stop'
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$sal = Join-Path $env:TEMP 'sahwa-lector'
$null = New-Item -ItemType Directory -Force $sal
$fuente = Join-Path $PSScriptRoot 'SahwaLector.cs'
$comun = '/nologo', '/target:winexe', '/optimize+', '/warn:4', '/r:System.Web.Extensions.dll', '/r:System.Security.dll', '/r:System.Windows.Forms.dll', '/r:System.Drawing.dll'
& $csc @comun /platform:x86 "/out:$sal\x86.exe" $fuente
if ($LASTEXITCODE) { throw 'No compiló la versión de 32 bits' }
& $csc @comun /platform:anycpu "/resource:$sal\x86.exe,x86.exe" "/out:$sal\SAHWA-Lector.exe" $fuente
if ($LASTEXITCODE) { throw 'No compiló la versión principal' }
$destino = Join-Path $PSScriptRoot '..\public\lector'
$null = New-Item -ItemType Directory -Force $destino
Compress-Archive -Force -Path "$sal\SAHWA-Lector.exe" -DestinationPath "$destino\SAHWA-Lector.zip"
Get-Item "$destino\SAHWA-Lector.zip" | Select-Object Name, Length
