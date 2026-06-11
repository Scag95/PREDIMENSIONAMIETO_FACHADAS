import math
from typing import Dict, Any, Tuple

# Base de datos de clases de madera (CTE DB-SE-M / EN 338)
# Resistencias en N/mm² (MPa), densidades en kg/m³, módulos en N/mm²
WOOD_DATABASE = {
    "C18": {
        "f_m_k": 18.0,
        "f_v_k": 3.4,
        "f_c_0_k": 18.0,
        "E_0_mean": 9000.0,
        "rho_mean": 380.0,
        "is_glulam": False
    },
    "C22": {
        "f_m_k": 22.0,
        "f_v_k": 3.5,
        "f_c_0_k": 20.0,
        "E_0_mean": 10000.0,
        "rho_mean": 410.0,
        "is_glulam": False
    },
    "C24": {
        "f_m_k": 24.0,
        "f_v_k": 4.0,
        "f_c_0_k": 21.0,
        "E_0_mean": 11000.0,
        "rho_mean": 420.0,
        "is_glulam": False
    },
    "C30": {
        "f_m_k": 30.0,
        "f_v_k": 4.0,
        "f_c_0_k": 23.0,
        "E_0_mean": 12000.0,
        "rho_mean": 460.0,
        "is_glulam": False
    },
    "GL24h": {
        "f_m_k": 24.0,
        "f_v_k": 3.5,
        "f_c_0_k": 24.0,
        "E_0_mean": 11500.0,
        "rho_mean": 420.0,
        "is_glulam": True
    },
    "GL28h": {
        "f_m_k": 28.0,
        "f_v_k": 3.5,
        "f_c_0_k": 28.0,
        "E_0_mean": 12600.0,
        "rho_mean": 480.0,
        "is_glulam": True
    }
}

def get_kmod(service_class: int, duration: str) -> float:
    """
    Devuelve kmod según CTE DB-SE-M Tabla 4.4 / Eurocódigo 5 para coníferas.
    """
    # Para madera aserrada y laminada de coníferas:
    if service_class == 1:
        if duration == "permanent":
            return 0.60
        elif duration == "short-term":
            return 0.90
        elif duration == "instantaneous":
            return 1.10
    else:  # Clase de servicio 2
        if duration == "permanent":
            return 0.60
        elif duration == "short-term":
            return 0.90
        elif duration == "instantaneous":
            return 1.10
    return 0.90  # Por defecto corto plazo

def get_kdef(service_class: int) -> float:
    """
    Devuelve kdef según CTE DB-SE-M Tabla 4.5.
    """
    if service_class == 1:
        return 0.60
    else:  # Clase de servicio 2
        return 0.80

def calculate_kc(
    E_mean: float,
    f_c_0_k: float,
    A: float,
    I_z: float,
    L_k: float,
    is_glulam: bool
) -> float:
    """
    Calcula el coeficiente de pandeo kc según CTE DB-SE-M Artículo 5.1.3 / Eurocódigo 5.
    Asume pandeo en el eje fuerte (puesto que el eje débil suele estar arriostrado por los tableros).
    """
    if L_k <= 0:
        return 1.0
        
    # Módulo de elasticidad del percentil 5 (E_0_05)
    # E_05 = 0.67 * E_mean para madera aserrada
    # E_05 = 0.84 * E_mean para madera laminada (GL)
    E_05 = (0.84 if is_glulam else 0.67) * E_mean
    
    # Radio de giro i = sqrt(I / A)
    i = math.sqrt(I_z / A)
    
    # Esbeltez lambda = L_k / i
    slenderness = L_k / i
    
    # Esbeltez límite/relativa lambda_rel
    lambda_rel = (slenderness / math.pi) * math.sqrt(f_c_0_k / E_05)
    
    if lambda_rel <= 0.3:
        return 1.0
        
    # Coeficiente beta_c (0.2 para madera maciza, 0.1 para madera laminada)
    beta_c = 0.1 if is_glulam else 0.2
    
    k = 0.5 * (1.0 + beta_c * (lambda_rel - 0.3) + lambda_rel**2)
    kc = 1.0 / (k + math.sqrt(k**2 - lambda_rel**2))
    
    return min(1.0, kc)

def run_wood_checks(
    wood_class: str,
    service_class: int,
    b: float,            # en mm
    h: float,            # en mm
    is_double: bool,
    L: float,            # Vano principal en m
    L_cant: float,       # Voladizo en m
    max_M: float,        # Momento ELU (kNm)
    max_V: float,        # Cortante ELU (kN)
    max_N: float,        # Axil de compresión ELU (kN)
    max_defl_wind: float, # Deflexión ELS por viento (mm)
    max_defl_live: float, # Deflexión ELS por sobrecarga horizontal (mm)
    max_defl_combo: float # Deflexión ELS combinada (mm)
) -> Dict[str, Any]:
    """
    Realiza las comprobaciones de ELU y ELS según CTE DB-SE-M / Eurocódigo 5.
    """
    props = WOOD_DATABASE.get(wood_class, WOOD_DATABASE["C24"])
    
    f_m_k = props["f_m_k"]
    f_v_k = props["f_v_k"]
    f_c_0_k = props["f_c_0_k"]
    E_mean = props["E_0_mean"]
    is_glulam = props["is_glulam"]
    
    # Factor de seguridad del material gamma_M
    gamma_M = 1.25 if is_glulam else 1.30
    
    # Dimensiones de la sección (convertir a metros para cálculo de propiedades geométricas)
    b_m = b / 1000.0
    h_m = h / 1000.0
    
    # Propiedades geométricas de la sección
    factor_sec = 2.0 if is_double else 1.0
    A = factor_sec * b_m * h_m                     # m²
    I_z = factor_sec * (b_m * h_m**3) / 12.0       # m⁴
    W_z = factor_sec * (b_m * h_m**2) / 6.0        # m³
    
    # Coeficiente kmod para ELU de corto plazo (viento + sobrecarga)
    kmod_elu = get_kmod(service_class, "short-term")
    
    # Resistencias de diseño
    f_m_d = kmod_elu * f_m_k / gamma_M            # N/mm²
    f_v_d = kmod_elu * f_v_k / gamma_M            # N/mm²
    f_c_0_d = kmod_elu * f_c_0_k / gamma_M        # N/mm²
    
    # --- 1. COMPROBACIÓN A FLEXIÓN SIMPLE ---
    # Tensión de flexión de diseño sigma_m_d = M_d / W_z
    # M en kNm -> M * 1e6 Nmm
    # W_z en m³ -> W_z * 1e9 mm³
    # sigma en N/mm²
    sigma_m_d = (max_M * 1e6) / (W_z * 1e9)
    bending_ratio = sigma_m_d / f_m_d
    
    # --- 2. COMPROBACIÓN A CORTANTE ---
    # Tensión tangencial tau_d = 1.5 * V_d / A_eff
    # V en kN -> V * 1e3 N
    # A_eff = kcr * A
    k_cr = 0.67
    A_eff_mm2 = (k_cr * A) * 1e6
    tau_d = 1.5 * (max_V * 1e3) / A_eff_mm2
    shear_ratio = tau_d / f_v_d
    
    # --- 3. COMPROBACIÓN A PANDEO (FLEXOCOMPRESIÓN) ---
    # Tensión de compresión paralela sigma_c_0_d = N_d / A
    sigma_c_0_d = (max_N * 1e3) / (A * 1e6)
    
    # Longitud de pandeo L_k (vano principal)
    L_k = L
    kc = calculate_kc(E_mean, f_c_0_k, A, I_z, L_k, is_glulam)
    
    # Comprobación de pandeo por flexocompresión
    if f_c_0_d > 0:
        buckling_ratio = (sigma_c_0_d / (kc * f_c_0_d)) + (sigma_m_d / f_m_d)
    else:
        buckling_ratio = bending_ratio
        
    # --- 4. COMPROBACIONES DE DEFORMACIÓN (ELS) ---
    # El límite de deflexión para fachadas/cerramientos según el requerimiento es L/200.
    # Para el voladizo el límite de deflexión es 2 * L_cant / 200 = L_cant / 100.
    # Determinamos la longitud característica L_ref
    L_ref = L
    limit_defl = (L_ref * 1000.0) / 200.0 # en mm
    
    # Evaluamos los tres casos de ELS requeridos:
    # Caso ELS 1: Deflexión por Viento solo
    defl_wind_ratio = max_defl_wind / limit_defl
    
    # Caso ELS 2: Deflexión por Sobrecarga de uso horizontal sola
    defl_live_ratio = max_defl_live / limit_defl
    
    # Caso ELS 3: Deflexión Combinada (Viento + Sobrecarga de uso)
    defl_combo_ratio = max_defl_combo / limit_defl
    
    # Formatear resultados detallados
    checks = {
        "flexion": {
            "ratio": round(bending_ratio, 3),
            "limit": 1.0,
            "actual_value": round(sigma_m_d, 2),
            "design_value": round(f_m_d, 2),
            "status": "PASS" if bending_ratio <= 1.0 else "FAIL"
        },
        "cortante": {
            "ratio": round(shear_ratio, 3),
            "limit": 1.0,
            "actual_value": round(tau_d, 2),
            "design_value": round(f_v_d, 2),
            "status": "PASS" if shear_ratio <= 1.0 else "FAIL"
        },
        "pandeo": {
            "ratio": round(buckling_ratio, 3),
            "limit": 1.0,
            "actual_value": round(sigma_c_0_d, 2),
            "design_value": round(kc * f_c_0_d, 2),
            "status": "PASS" if buckling_ratio <= 1.0 else "FAIL"
        },
        "flecha_viento": {
            "ratio": round(defl_wind_ratio, 3),
            "limit": round(limit_defl, 1),
            "actual_value": round(max_defl_wind, 2),
            "design_value": round(limit_defl, 1),
            "status": "PASS" if defl_wind_ratio <= 1.0 else "FAIL"
        },
        "flecha_sobrecarga": {
            "ratio": round(defl_live_ratio, 3),
            "limit": round(limit_defl, 1),
            "actual_value": round(max_defl_live, 2),
            "design_value": round(limit_defl, 1),
            "status": "PASS" if defl_live_ratio <= 1.0 else "FAIL"
        },
        "flecha_combinada": {
            "ratio": round(defl_combo_ratio, 3),
            "limit": round(limit_defl, 1),
            "actual_value": round(max_defl_combo, 2),
            "design_value": round(limit_defl, 1),
            "status": "PASS" if defl_combo_ratio <= 1.0 else "FAIL"
        }
    }
    
    # Resultado general (PASS si todos son PASS)
    overall_status = "PASS"
    for check_name, check_data in checks.items():
        if check_data["status"] == "FAIL":
            overall_status = "FAIL"
            break
            
    return {
        "checks": checks,
        "overall_status": overall_status,
        "kc": kc,
        "f_m_d": f_m_d,
        "f_v_d": f_v_d,
        "f_c_0_d": f_c_0_d,
        "A": A,
        "I_z": I_z,
        "W_z": W_z
    }
