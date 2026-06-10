import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import math
from typing import Dict, Any, List

from app.schemas import FacadeInput, FacadeOutput, CheckResult
from app.solver.matrix_solver import solve_facade_3d
from app.solver.wood_checks import run_wood_checks, WOOD_DATABASE

app = FastAPI(
    title="Calculadora de Fachadas de Madera",
    description="Backend de cálculo estructural para montantes de entramado ligero (CTE DB-SE-M / Eurocódigo 5)",
    version="1.0.0"
)

# Permitir CORS para desarrollo local
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # En desarrollo se permite todo
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health_check():
    return {"status": "ok", "message": "Servidor de cálculo activo y listo"}

@app.post("/calculate", response_model=FacadeOutput)
def calculate_facade(payload: FacadeInput):
    # Generar el layout primero para validar/buscar la pieza
    from app.solver.matrix_solver import generate_framing_layout_py
    pieces = generate_framing_layout_py(
        payload.width, payload.height, payload.max_spacing,
        payload.invert_spacing, payload.openings, payload.sections
    )
    
    pid = payload.selected_piece_id
    sel_piece = next((p for p in pieces if p['id'] == pid), None)
    
    if not sel_piece and pieces:
        # Buscar el primer elemento del layout como fallback
        sel_piece = pieces[0]
        pid = sel_piece['id']
        payload.selected_piece_id = pid
            
    # 1. Determinar la sección y el material del elemento seleccionado
    sec_key = 'largo'
    if 'durmiente' in pid:
        sec_key = 'durmiente'
    elif 'testero' in pid:
        sec_key = 'testero'
    elif 'jamba' in pid:
        sec_key = 'jamba'
    elif 'dintel' in pid:
        sec_key = 'dintel'
    elif 'alfeizar' in pid:
        sec_key = 'alfeizar'
    elif 'corto' in pid:
        sec_key = 'corto'
        
    selected_sec = getattr(payload.sections, sec_key)
    wood_class = selected_sec.material
    b = selected_sec.b
    h = selected_sec.h
    is_double = selected_sec.isDouble
    
    if wood_class not in WOOD_DATABASE:
        raise HTTPException(status_code=400, detail=f"Clase de madera '{wood_class}' no soportada.")
        
    # 2. Ejecutar el resolvedor matricial en 3D
    try:
        res_3d = solve_facade_3d(payload)
    except Exception as ex:
        import traceback
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Error en el análisis matricial 3D: {str(ex)}")
        
    is_vert = abs(sel_piece['x_start'] - sel_piece['x_end']) < 1e-4
    length = (sel_piece['y_end'] - sel_piece['y_start']) if is_vert else (sel_piece['x_end'] - sel_piece['x_start'])
    
    # 4. Ejecutar comprobaciones estructurales de madera CTE DB-SE-M
    checks_output = run_wood_checks(
        wood_class=wood_class,
        service_class=payload.service_class,
        b=b,
        h=h,
        is_double=is_double,
        L=length,
        L_cant=0.0,
        max_M=res_3d["max_moment"],
        max_V=res_3d["max_shear"],
        max_N=res_3d["max_axial"],
        max_defl_wind=res_3d["max_defl_wind"],
        max_defl_live=res_3d["max_defl_live"],
        max_defl_combo=res_3d["max_defl_combo"]
    )
    
    # 5. Convertir a formato Pydantic
    pydantic_checks = {}
    for name, detail in checks_output["checks"].items():
        pydantic_checks[name] = CheckResult(
            ratio=detail["ratio"],
            limit=detail["limit"],
            actual_value=detail["actual_value"],
            design_value=detail["design_value"],
            status=detail["status"]
        )
        
    # Calcular ratios de comprobación para todas las piezas para posibilitar el filtrado por ratio en el frontend
    for p in pieces:
        p_id = p['id']
        pRes = res_3d["all_pieces_results"].get(p_id)
        if not pRes:
            continue
        
        p_sec_key = 'largo'
        if 'durmiente' in p_id:
            p_sec_key = 'durmiente'
        elif 'testero' in p_id:
            p_sec_key = 'testero'
        elif 'jamba' in p_id:
            p_sec_key = 'jamba'
        elif 'dintel' in p_id:
            p_sec_key = 'dintel'
        elif 'alfeizar' in p_id:
            p_sec_key = 'alfeizar'
        elif 'corto' in p_id:
            p_sec_key = 'corto'
            
        selected_sec = getattr(payload.sections, p_sec_key)
        p_wood_class = selected_sec.material
        p_b = selected_sec.b
        p_h = selected_sec.h
        p_is_double = selected_sec.isDouble
        
        p_is_vert = abs(p['x_start'] - p['x_end']) < 1e-4
        p_length = (p['y_end'] - p['y_start']) if p_is_vert else (p['x_end'] - p['x_start'])
        
        p_max_M = max(abs(v) for v in pRes["diagram_M"]) if pRes["diagram_M"] else 0.0
        p_max_V = max(abs(v) for v in pRes["diagram_V"]) if pRes["diagram_V"] else 0.0
        p_max_defl = max(abs(v) for v in pRes["diagram_dz"]) if pRes["diagram_dz"] else 0.0
        
        p_checks = run_wood_checks(
            wood_class=p_wood_class,
            service_class=payload.service_class,
            b=p_b,
            h=p_h,
            is_double=p_is_double,
            L=p_length,
            L_cant=0.0,
            max_M=p_max_M,
            max_V=p_max_V,
            max_N=0.0,
            max_defl_wind=p_max_defl,
            max_defl_live=0.0,
            max_defl_combo=p_max_defl
        )
        
        p_max_ratio = 0.0
        for detail in p_checks["checks"].values():
            if detail["ratio"] > p_max_ratio:
                p_max_ratio = detail["ratio"]
                
        pRes["max_ratio"] = p_max_ratio
        pRes["overall_status"] = p_checks["overall_status"]
        pRes["checks"] = p_checks["checks"]

    return FacadeOutput(
        wind_pressure_qe=round(res_3d["wind_pressure_qe"], 3),
        wind_linear_load_pw=round(res_3d["wind_linear_load_pw"], 3),
        wood_weight_lineal=round(res_3d["wood_weight_lineal"], 3),
        dead_load_lineal=round(res_3d["dead_load_lineal"], 3),
        horizontal_point_load_fk=round(res_3d["horizontal_point_load_fk"], 3),
        
        max_moment=round(res_3d["max_moment"], 3),
        max_shear=round(res_3d["max_shear"], 3),
        max_axial=round(res_3d["max_axial"], 3),
        
        max_deflection_inst=round(max(res_3d["max_defl_wind"], res_3d["max_defl_live"]), 2),
        max_deflection_fin=round(res_3d["max_defl_combo"], 2),
        
        checks=pydantic_checks,
        overall_status=checks_output["overall_status"],
        
        diagram_y=res_3d["diagram_y"],
        diagram_M=res_3d["diagram_M"],
        diagram_V=res_3d["diagram_V"],
        diagram_defl=res_3d["diagram_defl"],
        all_pieces_results=res_3d["all_pieces_results"]
    )

if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
