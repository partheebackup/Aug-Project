# Start servers script
Write-Host "Starting Backend Server..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'E:\New Project\backend'; Write-Host 'Starting backend on port 9005...'; node server.js"

Start-Sleep -Seconds 3

Write-Host "Starting Frontend Server..." -ForegroundColor Green  
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'E:\New Project\frontend'; Write-Host 'Starting frontend on port 4111...'; npm run dev"

Write-Host "Servers should be starting in separate windows..." -ForegroundColor Yellow
Write-Host "Backend: http://localhost:9005" -ForegroundColor Cyan
Write-Host "Frontend: http://localhost:4111" -ForegroundColor Cyan
