# start.ps1
# Este script inicia tanto el backend como el frontend en ventanas separadas

Write-Host "Iniciando Backend..."
Start-Process powershell -ArgumentList "-NoExit", "-Command", ".\venv\Scripts\Activate.ps1; python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload"

Write-Host "Iniciando Frontend..."
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd frontend; npm run dev"

Write-Host "Ambos servidores han sido iniciados en nuevas ventanas."
Write-Host "El frontend estará disponible en http://localhost:5173"
Write-Host "El backend estará disponible en http://localhost:8000"
