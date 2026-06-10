import uvicorn
import sys
import os

# Asegurar que el directorio app está en el PYTHONPATH
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.main import app

if __name__ == "__main__":
    print("Iniciando Servidor de Cálculo Estructural (offline)...")
    print("Escuchando en http://127.0.0.1:8000")
    print("Presiona Ctrl+C para detener.")
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="info")
