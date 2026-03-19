
$baseUrl = "http://localhost:5031/api"
$ErrorActionPreference = "Stop"

function Print-Header {
    param ([string]$Title)
    Write-Host "`n=== $Title ===" -ForegroundColor Cyan
}

function Invoke-ApiRequest {
    param (
        [string]$Uri,
        [string]$Method,
        [string]$Body
    )
    try {
        if ($Body) {
            Invoke-RestMethod -Uri $Uri -Method $Method -Body $Body -ContentType "application/json"
        } else {
            Invoke-RestMethod -Uri $Uri -Method $Method
        }
    } catch {
        Write-Host "Error calling $Uri ($Method):" -ForegroundColor Red
        if ($_.Exception.Response) {
            $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
            Write-Host $reader.ReadToEnd() -ForegroundColor Red
        } else {
            Write-Host $_.Exception.Message -ForegroundColor Red
        }
        exit 1
    }
}

# --- 1. Register Evaluado ---
Print-Header "1. Registering Evaluado (Author)"
$evaluadoEmail = "author_" + (Get-Random) + "@gmail.com"
$evaluadoBody = @{
    Nombre = "Author User"
    Correo = $evaluadoEmail
    Password = "password123"
    Especialidad = "Full Stack"
} | ConvertTo-Json

$evaluado = Invoke-ApiRequest -Uri "$baseUrl/Auth/register-evaluado" -Method "Post" -Body $evaluadoBody
Write-Host "Evaluado Registered: $($evaluado.id) ($evaluadoEmail)" -ForegroundColor Green

# --- 2. Create Project with Files (Upload) ---
Print-Header "2. Uploading Project (Multipart/Form-Data)"
$autorId = $evaluado.id
$projectName = "Project Full Flow " + (Get-Random)

# Check for dummy files
if (-not (Test-Path "video.mp4")) { Set-Content "video.mp4" "DUMMY VIDEO CONTENT" }
if (-not (Test-Path "doc.pdf")) { Set-Content "doc.pdf" "DUMMY DOC CONTENT" }

# Use curl for multipart upload
$command = "C:\Windows\System32\curl.exe -X POST $baseUrl/Proyectos -F 'Nombre=$projectName' -F 'Descripcion=Test full flow' -F 'Estado=En Desarrollo' -F 'RepositorioUrl=http://github.com' -F 'AutorId=$autorId' -F 'VideoFile=@video.mp4' -F 'InformeFile=@doc.pdf' -s"
Write-Host "Running upload via curl..."
Invoke-Expression $command

# Retrieve the project to get its ID
Start-Sleep -Seconds 1
$projects = Invoke-ApiRequest -Uri "$baseUrl/Proyectos" -Method "Get" -Body $null
$project = $projects | Where-Object { $_.nombre -eq $projectName } | Select-Object -Last 1

if (-not $project) {
    Write-Host "FAILURE: Project not found after upload." -ForegroundColor Red
    exit 1
}
Write-Host "`nProject Created: $($project.id)" -ForegroundColor Green

# --- 3. Register Evaluador ---
Print-Header "3. Registering Evaluador (Judge)"
$evaluadorEmail = "judge_" + (Get-Random) + "@gmail.com"
$evaluadorBody = @{
    Nombre = "Judge User"
    Correo = $evaluadorEmail
    Password = "password123"
    Departamento = "QA"
} | ConvertTo-Json

$evaluador = Invoke-ApiRequest -Uri "$baseUrl/Auth/register-evaluador" -Method "Post" -Body $evaluadorBody
Write-Host "Evaluador Registered: $($evaluador.id) ($evaluadorEmail)" -ForegroundColor Green

# --- 4. Submit Evaluation ---
Print-Header "4. Submitting Evaluation"
$evalBody = @{
    ProyectoId = $project.id
    EvaluadorId = $evaluador.id
    CalidadCodigoPuntaje = 9
    CalidadCodigoJustificacion = "Excellent structure"
    FuncionalidadPuntaje = 10
    FuncionalidadJustificacion = "Works perfectly"
    UxUiPuntaje = 8
    UxUiJustificacion = "Nice colors"
} | ConvertTo-Json

$evaluation = Invoke-ApiRequest -Uri "$baseUrl/Evaluaciones" -Method "Post" -Body $evalBody
Write-Host "Evaluation Submitted: $($evaluation.id)" -ForegroundColor Green

# --- 5. Verify Project Stats ---
Print-Header "5. Verifying Project Stats (Averages)"
$updatedProject = Invoke-ApiRequest -Uri "$baseUrl/Proyectos/$($project.id)" -Method "Get" -Body $null

Write-Host "Total Evaluaciones: $($updatedProject.totalEvaluaciones)"
Write-Host "Promedio Calidad: $($updatedProject.promedioCalidadCodigo)"

if ($updatedProject.totalEvaluaciones -eq 1 -and $updatedProject.promedioCalidadCodigo -eq 9) {
    Write-Host "SUCCESS: Stats updated correctly!" -ForegroundColor Green
} else {
    Write-Host "FAILURE: Stats mismatch." -ForegroundColor Red
}

# --- 6. Verify File Download ---
Print-Header "6. Verifying File Download"
if ($updatedProject.evidenciasVideoIds.Count -gt 0) {
    $videoId = $updatedProject.evidenciasVideoIds[0]
    $downloadUrl = "$baseUrl/Proyectos/download/$videoId"
    $outputPath = "c:\Codejury\downloaded_test_video.mp4"
    
    Write-Host "Downloading video ($videoId)..."
    Invoke-WebRequest -Uri $downloadUrl -OutFile $outputPath
    
    if (Test-Path $outputPath) {
        Write-Host "SUCCESS: File downloaded to $outputPath" -ForegroundColor Green
    } else {
        Write-Host "FAILURE: File download failed." -ForegroundColor Red
    }
} else {
    Write-Host "WARNING: No video ID found in project." -ForegroundColor Yellow
}

Print-Header "TEST COMPLETE"
