# Keyword Magic Clean

Aplicación Full-Stack para automatizar la limpieza, filtrado y clasificación masiva de keywords SEO con Inteligencia Artificial (Google Gemini). Ideal para procesar exportaciones de SEMrush, Ahrefs u otras herramientas con miles de filas.

## Capturas

![Vista 1](docs/shot-1.png)


## Arquitectura

- **Backend:** FastAPI (Python) — Procesamiento asíncrono en segundo plano con chunking inteligente.
- **Frontend:** React + Vite — Interfaz moderna y limpia con tracking de progreso en tiempo real.
- **Base de datos:** PostgreSQL (Railway) / SQLite (desarrollo local).

## Requisitos Previos

- **Python 3.11+**
- **Node.js 20+**
- **Clave de API de Google Gemini** (`GEMINI_API_KEY`)

## Desarrollo Local

### 1. Variables de Entorno

Copia el archivo de ejemplo y completa con tus valores:

```bash
cp .env.example .env
```

### 2. Backend (Python)

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 3. Frontend (React/Node)

```powershell
cd frontend
npm install
```

### 4. Iniciar la aplicación

Ejecuta ambos servidores en terminales separadas:

```powershell
# Terminal 1 - Backend (raíz del proyecto, venv activado)
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 2 - Frontend
cd frontend
npm run dev
```

O usa el script de inicio rápido:

```powershell
.\start.ps1
```

La app estará en `http://localhost:5173` (dev) o `http://localhost:8000` (producción).

## Deployment en Railway

1. Sube el proyecto a un repositorio en GitHub.
2. En Railway, crea un nuevo proyecto desde tu repo de GitHub.
3. Railway detectará automáticamente la configuración via `nixpacks.toml`.
4. Añade las siguientes **variables de entorno** en Railway:
   - `GEMINI_API_KEY`
   - `DATABASE_URL` (Railway lo genera si agregas un servicio PostgreSQL)
   - `APP_USER`
   - `APP_PASSWORD`
   - `SECRET_KEY`
5. Deploy automático. Railway construirá el frontend y lo servirá junto al backend.

### Base de datos

Agrega un servicio **PostgreSQL** en Railway. La variable `DATABASE_URL` se conectará automáticamente si la vinculas al servicio.

## Uso

1. Ingresa con tus credenciales (`APP_USER` / `APP_PASSWORD`).
2. Llena los campos del formulario con el contexto de tu negocio.
3. Arrastra y suelta un archivo `.xlsx` o `.csv`.
4. Haz clic en "Iniciar Limpieza Mágica".
5. Descarga el Excel resultante con dos hojas:
   - **Keywords Procesadas**: Lista limpia, categorizada por intención de búsqueda.
   - **Keywords Descartadas**: Registro con razón de exclusión para auditorías.
