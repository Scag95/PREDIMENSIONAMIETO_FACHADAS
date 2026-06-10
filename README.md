# Calculadora de Fachadas de Madera (Entramado Ligero)

Este proyecto es una herramienta para el cálculo y predimensionamiento estructural de montantes de fachadas de entramado ligero de madera según las normativas **CTE DB-SE-M / CTE DB-SE-AE** (España) y el **Eurocódigo 5** (EN 1995-1-1).

---

## 🛠️ Stack Tecnológico

- **Backend (API)**: [FastAPI](https://fastapi.tiangolo.com/) (Python) con [NumPy](https://numpy.org/) para el resolvedor matricial y validación de datos mediante [Pydantic](https://docs.pydantic.dev/).
- **Frontend (UI)**: [React](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) (usando [Vite](https://vite.dev/)), [Recharts](https://recharts.org/) para gráficos estructurales, e iconos con [Lucide React](https://lucide.dev/).
- **Empaquetado offline**: [PyInstaller](https://pyinstaller.org/) para compilar el backend de cálculo en un ejecutable `.exe` independiente para uso local.

---

## 📁 Estructura del Código

```
PREDIMENSIONAMIETO_FACHADAS/
├── backend/                  # (Reservado para fases posteriores)
│   ├── app/
│   │   ├── main.py               # Servidor FastAPI y Endpoints
│   │   ├── schemas.py            # Modelos de validación de entrada/salida (Pydantic)
│   │   └── solver/
│   │       ├── matrix_solver.py  # Resolvedor matricial 2D (NumPy) para vigas con voladizo
│   │       └── wood_checks.py    # Comprobaciones de flexión, cortante, pandeo y flechas (CTE/EC5)
│   ├── requirements.txt          # Dependencias de Python
│   ├── run_server.py             # Script de entrada para PyInstaller
│   ├── test_solver.py            # Script de pruebas automáticas del resolvedor
│   └── build_backend.py          # Script de compilación a ejecutable (.exe)
├── frontend/
│   ├── src/
│   │   ├── App.tsx               # Interfaz interactiva de la aplicación
│   │   ├── index.css             # Estilos estéticos premium (modo oscuro + glassmorphism)
│   │   └── main.tsx              # Punto de entrada de React
│   ├── package.json              # Dependencias de Node.js
│   └── vite.config.ts            # Configuración de Vite
└── README.md                     # Este archivo
```

---

## 🚀 Guía de Inicio Rápido (Desarrollo)

### 1. Iniciar el Backend (FastAPI)

1. Ve al directorio `backend`:
   ```bash
   cd backend
   ```
2. Crea e instala el entorno virtual (si no lo has hecho ya):
   ```bash
   python -m venv venv
   venv\Scripts\activate
   pip install -r requirements.txt
   ```
3. Arranca el backend en modo desarrollo:
   ```bash
   python app/main.py
   ```
   El servidor estará disponible en `http://127.0.0.1:8000`. Puedes consultar la documentación interactiva Swagger en `http://127.0.0.1:8000/docs`.

### 2. Iniciar el Frontend (React)

1. Ve al directorio `frontend`:
   ```bash
   cd ../frontend
   ```
2. Instala las dependencias de Node:
   ```bash
   npm install
   ```
3. Inicia el servidor de desarrollo local:
   ```bash
   npm run dev
   ```
   La aplicación se abrirá en `http://localhost:5173`. La interfaz se conectará de manera automática con el backend de FastAPI local.

---

## 📦 Compilación a Aplicación Local (Fase 1)

Para generar la versión autoejecutable offline sin requerir Python instalado en la máquina final:

1. Ejecuta el script de compilación del backend en la carpeta `backend`:
   ```bash
   cd backend
   python build_backend.py
   ```
2. Esto creará un archivo único ejecutable en `backend/dist/calculadora_backend.exe`.
3. Para la versión final de escritorio, se puede levantar este ejecutable en segundo plano (localhost) mediante la interfaz gráfica del instalador (por ejemplo, con Tauri o Electron).
