@echo off
cd /d "%~dp0"
if not exist node_modules (
  echo Instalando dependencias por primera vez...
  call npm install
)
echo.
echo Noche de Velitas disponible en http://localhost:3000
echo Cierra esta ventana para detener el servidor.
call npm run dev
