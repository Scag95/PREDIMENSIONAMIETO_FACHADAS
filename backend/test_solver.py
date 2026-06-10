from app.solver.matrix_solver import solve_facade_3d, build_facade_mesh
from app.solver.wood_checks import run_wood_checks
import numpy as np

class MockSection:
    def __init__(self, b, h, material, isDouble):
        self.b = b
        self.h = h
        self.material = material
        self.isDouble = isDouble

class MockSections:
    def __init__(self):
        self.durmiente = MockSection(90, 140, 'C24', False)
        self.testero = MockSection(90, 140, 'C24', False)
        self.jamba = MockSection(90, 140, 'C24', False)
        self.dintel = MockSection(90, 140, 'C24', False)
        self.alfeizar = MockSection(90, 140, 'C24', False)
        self.largo = MockSection(90, 140, 'C24', False)
        self.corto = MockSection(90, 140, 'C24', False)

class MockOpening:
    def __init__(self, id, type, x, y, w, h):
        self.id = id
        self.type = type
        self.x = x
        self.y = y
        self.w = w
        self.h = h

class MockPayload:
    def __init__(self):
        self.width = 5.0
        self.height = 3.0
        self.max_spacing = 0.6
        self.invert_spacing = False
        self.openings = [
            MockOpening('1', 'ventana', 1.2, 1.0, 1.2, 1.2)
        ]
        self.sections = MockSections()
        self.selected_piece_id = 'montante-largo-1'
        self.wind_zone = 'A'
        self.building_height = 10.0
        self.terrain_category = 'IV'
        self.cp_coefficient = 0.8
        self.additional_dead_load = 0.5
        self.horizontal_live_load = 1.0
        self.service_class = 1

def test():
    print("Iniciando prueba del resolvedor matricial en 3D de entramado completo...")
    
    payload = MockPayload()
    
    # Obtener malla de depuración
    nodes, elements, pieces = build_facade_mesh(payload)
    print(f"Total de Nudos: {len(nodes)}")
    print(f"Total de Elementos: {len(elements)}")
    
    res = solve_facade_3d(payload)
    
    print("\n--- RESULTADOS DEL SOLVER 3D ---")
    print(f"Momento Flector Máximo del Montante Seleccionado: {res['max_moment']:.4f} kNm")
    print(f"Cortante Máximo del Montante Seleccionado: {res['max_shear']:.4f} kN")
    print(f"Axil Máximo del Montante Seleccionado: {res['max_axial']:.4f} kN")
    print(f"Flecha por Viento Sola del Montante Seleccionado: {res['max_defl_wind']:.4f} mm")
    print(f"Flecha Combinada del Montante Seleccionado: {res['max_defl_combo']:.4f} mm")
    
    # Imprimir desplazamientos de los nudos para diagnosticar la inestabilidad
    # Re-solviendo una combinación simple de viento solo para extraer desplazamientos globales
    # Usamos la lógica interna de solve_facade_3d
    # Para no duplicar todo el código, simplemente buscaremos si podemos inspeccionar
    # los valores de res o imprimir nudos con coordenadas y deflexiones.
    print("\n--- DIAGNÓSTICO DE DESPLAZAMIENTOS EN NUDOS ---")
    # Buscamos los desplazamientos del diagrama
    for y_val, defl_val in zip(res['diagram_y'][:10], res['diagram_defl'][:10]):
        print(f"Y = {y_val:.3f}m | Flecha = {defl_val:.4e} mm")
        
if __name__ == "__main__":
    test()
