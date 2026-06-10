import os
import subprocess
import sys

def build():
    print("Iniciando empaquetado del Backend con PyInstaller...")
    
    # Directorio base
    base_dir = os.path.dirname(os.path.abspath(__file__))
    entry_point = os.path.join(base_dir, "run_server.py")
    
    # Definir importaciones ocultas requeridas por uvicorn y fastapi
    hidden_imports = [
        "uvicorn.protocols.http.auto",
        "uvicorn.protocols.http",
        "uvicorn.protocols.websockets.auto",
        "uvicorn.protocols.websockets",
        "uvicorn.loops.auto",
        "uvicorn.loops",
        "uvicorn.lifespan.on",
        "uvicorn.lifespan",
        "uvicorn.logging",
        "typing_extensions",
        "pydantic",
        "fastapi",
        "numpy"
    ]
    
    # Comando de PyInstaller
    cmd = [
        sys.executable, "-m", "PyInstaller",
        "--onefile",
        "--name=calculadora_backend",
        "--clean",
        f"--workpath={os.path.join(base_dir, 'build')}",
        f"--distpath={os.path.join(base_dir, 'dist')}",
    ]
    
    # Añadir importaciones ocultas
    for imp in hidden_imports:
        cmd.extend(["--hidden-import", imp])
        
    cmd.append(entry_point)
    
    print(f"Ejecutando comando: {' '.join(cmd)}")
    
    try:
        # Ejecutar PyInstaller en el entorno virtual
        result = subprocess.run(cmd, check=True, cwd=base_dir)
        print("\n¡Empaquetado completado con éxito!")
        print(f"El ejecutable se encuentra en: {os.path.join(base_dir, 'dist', 'calculadora_backend.exe')}")
    except subprocess.CalledProcessError as e:
        print(f"\nError durante el empaquetado: {e}", file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    build()
