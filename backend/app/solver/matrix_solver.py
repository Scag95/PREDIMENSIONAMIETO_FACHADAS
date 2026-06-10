import numpy as np
import math
from typing import List, Dict, Any, Tuple

# Base de datos de clases de madera (para uso interno si es necesario)
WOOD_DATABASE = {
    "C18": {"E_mean": 9000.0, "rho_mean": 380.0},
    "C24": {"E_mean": 11000.0, "rho_mean": 420.0},
    "C30": {"E_mean": 12000.0, "rho_mean": 460.0},
    "GL24h": {"E_mean": 11500.0, "rho_mean": 420.0},
    "GL28h": {"E_mean": 12600.0, "rho_mean": 480.0}
}

def distribute_studs_in_interval(L: float, max_spacing: float, invert_spacing: bool, proximity_limit: float = 0.15) -> List[float]:
    d = []
    current_d = 0.0
    while True:
        next_d = current_d + max_spacing
        remaining = L - next_d
        if remaining < proximity_limit:
            if L - current_d > max_spacing:
                halfway = (current_d + L) / 2.0
                d.append(halfway)
            break
        else:
            d.append(next_d)
            current_d = next_d
            
    if invert_spacing:
        d = [L - val for val in d]
        
    d.sort()
    return d

def generate_framing_layout_py(width: float, height: float, max_spacing: float, invert_spacing: bool, openings: List[Any], sections: Any) -> List[Dict[str, Any]]:
    pieces = []
    
    # Dimensiones transversales en m
    w_durmiente = sections.durmiente.b / 1000.0
    w_testero = sections.testero.b / 1000.0
    w_jamba = sections.jamba.b / 1000.0
    w_dintel = sections.dintel.b / 1000.0
    w_alfeizar = sections.alfeizar.b / 1000.0
    w_largo = sections.largo.b / 1000.0
    w_corto = sections.corto.b / 1000.0
    w_borde = w_largo

    # 1. DURMIENTE
    pieces.append({
        'id': 'durmiente',
        'type': 'durmiente',
        'x_start': 0.0, 'y_start': w_durmiente / 2.0,
        'x_end': width, 'y_end': w_durmiente / 2.0,
        'b': sections.durmiente.b, 'h': sections.durmiente.h, 'material': sections.durmiente.material, 'is_double': sections.durmiente.isDouble
    })

    # 2. TESTERO
    pieces.append({
        'id': 'testero',
        'type': 'testero',
        'x_start': 0.0, 'y_start': height - w_testero / 2.0,
        'x_end': width, 'y_end': height - w_testero / 2.0,
        'b': sections.testero.b, 'h': sections.testero.h, 'material': sections.testero.material, 'is_double': sections.testero.isDouble
    })

    # 3. MONTANTES DE BORDE
    pieces.append({
        'id': 'borde-izq',
        'type': 'borde',
        'x_start': w_borde / 2.0, 'y_start': w_durmiente / 2.0,
        'x_end': w_borde / 2.0, 'y_end': height - w_testero / 2.0,
        'b': sections.largo.b, 'h': sections.largo.h, 'material': sections.largo.material, 'is_double': sections.largo.isDouble
    })
    pieces.append({
        'id': 'borde-der',
        'type': 'borde',
        'x_start': width - w_borde / 2.0, 'y_start': w_durmiente / 2.0,
        'x_end': width - w_borde / 2.0, 'y_end': height - w_testero / 2.0,
        'b': sections.largo.b, 'h': sections.largo.h, 'material': sections.largo.material, 'is_double': sections.largo.isDouble
    })

    # 4. MONTANTES DE HUECO (JAMBAS)
    for op in openings:
        pieces.append({
            'id': f'jamba-izq-{op.id}',
            'type': 'jamba',
            'x_start': op.x - w_jamba / 2.0, 'y_start': w_durmiente / 2.0,
            'x_end': op.x - w_jamba / 2.0, 'y_end': height - w_testero / 2.0,
            'b': sections.jamba.b, 'h': sections.jamba.h, 'material': sections.jamba.material, 'is_double': sections.jamba.isDouble
        })
        pieces.append({
            'id': f'jamba-der-{op.id}',
            'type': 'jamba',
            'x_start': op.x + op.w + w_jamba / 2.0, 'y_start': w_durmiente / 2.0,
            'x_end': op.x + op.w + w_jamba / 2.0, 'y_end': height - w_testero / 2.0,
            'b': sections.jamba.b, 'h': sections.jamba.h, 'material': sections.jamba.material, 'is_double': sections.jamba.isDouble
        })

        # 5. DINTELES
        pieces.append({
            'id': f'dintel-{op.id}',
            'type': 'dintel',
            'x_start': op.x - w_jamba / 2.0, 'y_start': op.y + op.h + w_dintel / 2.0,
            'x_end': op.x + op.w + w_jamba / 2.0, 'y_end': op.y + op.h + w_dintel / 2.0,
            'b': sections.dintel.b, 'h': sections.dintel.h, 'material': sections.dintel.material, 'is_double': sections.dintel.isDouble
        })

        # 6. ALFEIZARES (Solo para ventanas, Y > 0)
        if op.type == 'ventana' and op.y > 0:
            pieces.append({
                'id': f'alfeizar-{op.id}',
                'type': 'alfeizar',
                'x_start': op.x - w_jamba / 2.0, 'y_start': op.y - w_alfeizar / 2.0,
                'x_end': op.x + op.w + w_jamba / 2.0, 'y_end': op.y - w_alfeizar / 2.0,
                'b': sections.alfeizar.b, 'h': sections.alfeizar.h, 'material': sections.alfeizar.material, 'is_double': sections.alfeizar.isDouble
            })

    # 7 & 8. DISTRIBUCIÓN POR INTERVALOS DE MONTANTES MODULARES Y CORTOS
    fixed_centers = []
    fixed_centers.append(w_borde / 2.0)
    
    sorted_openings = sorted(openings, key=lambda op: op.x)
    for op in sorted_openings:
        fixed_centers.append(op.x - w_jamba / 2.0)
        fixed_centers.append(op.x + op.w + w_jamba / 2.0)
        
    fixed_centers.append(width - w_borde / 2.0)
    fixed_centers.sort()
    
    largo_count = 1
    corto_sup_count = 1
    corto_inf_count = 1
    
    for i in range(len(fixed_centers) - 1):
        x_start = fixed_centers[i]
        x_end = fixed_centers[i+1]
        L = x_end - x_start
        if L <= 0.001:
            continue
            
        inside_op = None
        for op in sorted_openings:
            jamba_izq = op.x - w_jamba / 2.0
            jamba_der = op.x + op.w + w_jamba / 2.0
            if abs(x_start - jamba_izq) < 0.001 and abs(x_end - jamba_der) < 0.001:
                inside_op = op
                break
                
        offsets = distribute_studs_in_interval(L, max_spacing, invert_spacing)
        
        if inside_op is not None:
            # Montantes cortos dentro del rango horizontal del hueco
            for offset in offsets:
                x_corto = x_start + offset
                
                y_sup = inside_op.y + inside_op.h + w_dintel / 2.0
                h_sup = height - w_testero / 2.0 - y_sup
                if h_sup > 0.01:
                    pieces.append({
                        'id': f'montante-corto-sup-{inside_op.id}-{corto_sup_count}',
                        'type': 'montante-corto-sup',
                        'x_start': x_corto, 'y_start': y_sup,
                        'x_end': x_corto, 'y_end': height - w_testero / 2.0,
                        'b': sections.corto.b, 'h': sections.corto.h, 'material': sections.corto.material, 'is_double': sections.corto.isDouble
                    })
                    corto_sup_count += 1
                    
                if inside_op.type == 'ventana' and inside_op.y > 0:
                    y_inf = w_durmiente / 2.0
                    h_inf = inside_op.y - w_alfeizar / 2.0 - y_inf
                    if h_inf > 0.01:
                        pieces.append({
                            'id': f'montante-corto-inf-{inside_op.id}-{corto_inf_count}',
                            'type': 'montante-corto-inf',
                            'x_start': x_corto, 'y_start': y_inf,
                            'x_end': x_corto, 'y_end': inside_op.y - w_alfeizar / 2.0,
                            'b': sections.corto.b, 'h': sections.corto.h, 'material': sections.corto.material, 'is_double': sections.corto.isDouble
                        })
                        corto_inf_count += 1
        else:
            # Montantes largos fuera del rango horizontal de los huecos
            for offset in offsets:
                x_mod = x_start + offset
                pieces.append({
                    'id': f'montante-largo-{largo_count}',
                    'type': 'montante-largo',
                    'x_start': x_mod, 'y_start': w_durmiente / 2.0,
                    'x_end': x_mod, 'y_end': height - w_testero / 2.0,
                    'b': sections.largo.b, 'h': sections.largo.h, 'material': sections.largo.material, 'is_double': sections.largo.isDouble
                })
                largo_count += 1

    return pieces

def get_tributary_widths_py(pieces: List[Dict[str, Any]], width: float) -> Dict[str, float]:
    v_pieces = [p for p in pieces if p['type'] in ['borde', 'jamba', 'montante-largo', 'montante-corto-sup', 'montante-corto-inf']]
    v_pieces.sort(key=lambda p: p['x_start'])
    
    trib_widths = {}
    for p in v_pieces:
        y_mid = (p['y_start'] + p['y_end']) / 2.0
        neighbors = [o for o in v_pieces if o['y_start'] <= y_mid <= o['y_end']]
        neighbors.sort(key=lambda o: o['x_start'])
        
        try:
            idx = neighbors.index(p)
        except ValueError:
            trib_widths[p['id']] = 0.6
            continue
        
        x_left = 0.0
        if idx > 0:
            x_left = (neighbors[idx - 1]['x_start'] + p['x_start']) / 2.0
        else:
            x_left = 0.0
            
        x_right = width
        if idx < len(neighbors) - 1:
            x_right = (neighbors[idx + 1]['x_start'] + p['x_start']) / 2.0
        else:
            x_right = width
            
        trib_widths[p['id']] = x_right - x_left
        
    return trib_widths

def get_element_tributary_width_py(el_parent_id: str, y_mid: float, pieces: List[Dict[str, Any]], width: float) -> float:
    # Filtrar montantes verticales que existen en y_mid
    v_pieces = [p for p in pieces if p['type'] in ['borde', 'jamba', 'montante-largo', 'montante-corto-sup', 'montante-corto-inf']]
    v_active = [p for p in v_pieces if p['y_start'] - 1e-4 <= y_mid <= p['y_end'] + 1e-4]
    
    # Ordenar por coordenada x
    v_active.sort(key=lambda p: p['x_start'])
    
    parent = next((p for p in pieces if p['id'] == el_parent_id), None)
    if not parent:
        return 0.6
        
    try:
        idx = v_active.index(parent)
    except ValueError:
        return 0.6
        
    x_curr = parent['x_start']
    
    # Límite izquierdo
    if idx > 0:
        x_left = (v_active[idx - 1]['x_start'] + x_curr) / 2.0
    else:
        x_left = 0.0
        
    # Límite derecho
    if idx < len(v_active) - 1:
        x_right = (v_active[idx + 1]['x_start'] + x_curr) / 2.0
    else:
        x_right = width
        
    return x_right - x_left

def build_facade_mesh(payload: Any) -> Tuple[List[Tuple[float, float]], List[Dict[str, Any]], List[Dict[str, Any]]]:
    pieces = generate_framing_layout_py(
        payload.width, payload.height, payload.max_spacing,
        payload.invert_spacing, payload.openings, payload.sections
    )
    
    x_coords = set()
    for p in pieces:
        x_coords.add(p['x_start'])
        x_coords.add(p['x_end'])
    
    y_coords = set()
    y_coords.add(0.0)
    y_coords.add(payload.height)
    if 1.2 < payload.height:
        y_coords.add(1.2)
    for p in pieces:
        y_coords.add(p['y_start'])
        y_coords.add(p['y_end'])
        
    x_coords = sorted(list({round(x, 5) for x in x_coords}))
    y_coords = sorted(list({round(y, 5) for y in y_coords}))
    
    nodes = []
    for x in x_coords:
        for y in y_coords:
            on_bar = False
            for p in pieces:
                if abs(p['x_start'] - p['x_end']) < 1e-4: # vertical
                    if abs(x - p['x_start']) < 1e-4 and p['y_start'] - 1e-4 <= y <= p['y_end'] + 1e-4:
                        on_bar = True
                        break
                else: # horizontal
                    if abs(y - p['y_start']) < 1e-4 and p['x_start'] - 1e-4 <= x <= p['x_end'] + 1e-4:
                        on_bar = True
                        break
            if on_bar:
                nodes.append((x, y))
                
    nodes = sorted(list(set(nodes)), key=lambda pt: (pt[0], pt[1]))
    
    elements = []
    for p in pieces:
        bar_nodes = []
        for n_idx, (nx, ny) in enumerate(nodes):
            if abs(p['x_start'] - p['x_end']) < 1e-4: # vertical
                if abs(nx - p['x_start']) < 1e-4 and p['y_start'] - 1e-4 <= ny <= p['y_end'] + 1e-4:
                    bar_nodes.append((n_idx, ny))
            else: # horizontal
                if abs(ny - p['y_start']) < 1e-4 and p['x_start'] - 1e-4 <= nx <= p['x_end'] + 1e-4:
                    bar_nodes.append((n_idx, nx))
        
        bar_nodes.sort(key=lambda item: item[1])
        
        for k in range(len(bar_nodes) - 1):
            n1 = bar_nodes[k][0]
            n2 = bar_nodes[k+1][0]
            
            release_n1 = False
            release_n2 = False
            
            if p['type'] in ['durmiente', 'testero']:
                pass
            elif p['type'] in ['dintel', 'alfeizar']:
                if k == 0:
                    release_n1 = True
                if k == len(bar_nodes) - 2:
                    release_n2 = True
            else: # montantes
                if k == 0:
                    release_n1 = True
                if k == len(bar_nodes) - 2:
                    release_n2 = True
            
            elements.append({
                'n1': n1,
                'n2': n2,
                'parent_id': p['id'],
                'type': p['type'],
                'b': p['b'],
                'h': p['h'],
                'material': p['material'],
                'is_double': p['is_double'],
                'release_n1': release_n1,
                'release_n2': release_n2
            })
            
    return nodes, elements, pieces

def get_element_matrices_3d(el: Dict[str, Any], nodes: List[Tuple[float, float]], E: float, G: float, p_w: float, p_g: float) -> Tuple[np.ndarray, np.ndarray, float]:
    n1_coord = nodes[el['n1']]
    n2_coord = nodes[el['n2']]
    
    L_e = math.sqrt((n2_coord[0] - n1_coord[0])**2 + (n2_coord[1] - n1_coord[1])**2)
    if L_e < 1e-5:
        L_e = 1e-5
        
    b_m = el['b'] / 1000.0
    h_m = el['h'] / 1000.0
    
    factor_sec = 2.0 if el['is_double'] else 1.0
    A = factor_sec * b_m * h_m
    I_y = factor_sec * (b_m * h_m**3) / 12.0
    I_z = factor_sec * (h_m * b_m**3) / 12.0
    
    b_min = min(b_m, h_m)
    b_max = max(b_m, h_m)
    J = (1.0 / 3.0) * (b_min**3) * b_max * (1.0 - 0.63 * b_min / b_max)
    if el['is_double']:
        J *= 2.0
        
    K_local = np.zeros((12, 12))
    
    # Rigidez Axial (0, 6)
    axial = E * A / L_e
    K_local[0, 0] = axial
    K_local[6, 6] = axial
    K_local[0, 6] = -axial
    K_local[6, 0] = -axial
    
    # Torsión (3, 9) + resorte elástico muy pequeño (1e-6)
    torsion = G * J / L_e
    K_local[3, 3] = torsion + 1e-6
    K_local[9, 9] = torsion + 1e-6
    K_local[3, 9] = -torsion
    K_local[9, 3] = -torsion
    
    # Flexión en plano local xy (Inercia Iz, GDLs 1, 5, 7, 11)
    bz = 12.0 * E * I_z / (L_e**3)
    cz = 6.0 * E * I_z / (L_e**2)
    dz = 4.0 * E * I_z / L_e
    ez = 2.0 * E * I_z / L_e
    K_local[1, 1] = bz; K_local[1, 5] = cz; K_local[1, 7] = -bz; K_local[1, 11] = cz
    K_local[5, 1] = cz; K_local[5, 5] = dz; K_local[5, 7] = -cz; K_local[5, 11] = ez
    K_local[7, 1] = -bz; K_local[7, 5] = -cz; K_local[7, 7] = bz; K_local[7, 11] = -cz
    K_local[11, 1] = cz; K_local[11, 5] = ez; K_local[11, 7] = -cz; K_local[11, 11] = dz
    
    # Flexión fuera de plano local xz (Inercia Iy, GDLs 2, 4, 8, 10)
    by = 12.0 * E * I_y / (L_e**3)
    cy = 6.0 * E * I_y / (L_e**2)
    dy = 4.0 * E * I_y / L_e
    ey = 2.0 * E * I_y / L_e
    K_local[2, 2] = by; K_local[2, 4] = -cy; K_local[2, 8] = -by; K_local[2, 10] = -cy
    K_local[4, 2] = -cy; K_local[4, 4] = dy; K_local[4, 8] = cy; K_local[4, 10] = ey
    K_local[8, 2] = -by; K_local[8, 4] = cy; K_local[8, 8] = by; K_local[8, 10] = cy
    K_local[10, 2] = -cy; K_local[10, 4] = ey; K_local[10, 8] = cy; K_local[10, 10] = dy
    
    # Fuerzas de empotramiento perfecto local F_local
    F_local = np.zeros(12)
    is_vertical = abs(n2_coord[0] - n1_coord[0]) < 1e-4
    
    # Cargas aplicadas
    # Viento p_w perpendicular (actúa en Z global -> local z positivo)
    w_z = p_w
    # Cargas gravitatorias (actúan en -Y global)
    # Si es vertical: actúa en -x local
    # Si es horizontal: actúa en -y local
    w_x = -p_g if is_vertical else 0.0
    w_y = 0.0 if is_vertical else -p_g
    
    # Axial local
    if abs(w_x) > 1e-6:
        F_local[0] = w_x * L_e / 2.0
        F_local[6] = w_x * L_e / 2.0
        
    # Flexión en plano (local y)
    if abs(w_y) > 1e-6:
        F_local[1] = w_y * L_e / 2.0
        F_local[5] = w_y * L_e**2 / 12.0
        F_local[7] = w_y * L_e / 2.0
        F_local[11] = -w_y * L_e**2 / 12.0
        
    # Flexión fuera de plano (local z)
    if abs(w_z) > 1e-6:
        F_local[2] = w_z * L_e / 2.0
        F_local[4] = -w_z * L_e**2 / 12.0
        F_local[8] = w_z * L_e / 2.0
        F_local[10] = w_z * L_e**2 / 12.0
        
    # Condensación estática para liberaciones de momento
    releases = []
    if el['release_n1']:
        releases.extend([4, 5]) # My, Mz del nudo 1
    if el['release_n2']:
        releases.extend([10, 11]) # My, Mz del nudo 2
        
    if releases:
        c = list(releases)
        r = [i for i in range(12) if i not in c]
        
        K_rr = K_local[r, :][:, r]
        K_rc = K_local[r, :][:, c]
        K_cr = K_local[c, :][:, r]
        K_cc = K_local[c, :][:, c]
        
        F_r = F_local[r]
        F_c = F_local[c]
        
        K_cc_inv = np.linalg.inv(K_cc)
        
        K_cond = np.zeros((12, 12))
        F_cond = np.zeros(12)
        
        K_cond[np.ix_(r, r)] = K_rr - K_rc @ K_cc_inv @ K_cr
        F_cond[r] = F_r - K_rc @ K_cc_inv @ F_c
        
        # Rigidez elástica infinitesimal de resorte en las articulaciones
        for idx in c:
            K_cond[idx, idx] = 1e-6
            F_cond[idx] = 0.0
            
        K_local = K_cond
        F_local = F_cond
        
    return K_local, F_local, L_e

def solve_facade_3d(payload: Any) -> Dict[str, Any]:
    # 1. Crear malla y elementos
    nodes, elements, pieces = build_facade_mesh(payload)
    
    # 2. Módulo de elasticidad del material de la pieza seleccionada
    selected_piece = next((p for p in pieces if p['id'] == payload.selected_piece_id), None)
    if not selected_piece:
        # Por defecto usar los valores del primer montante largo
        selected_piece = next((p for p in pieces if p['type'] == 'montante-largo'), pieces[0])
        
    wood_class = selected_piece['material']
    props = WOOD_DATABASE.get(wood_class, WOOD_DATABASE["C24"])
    E_kNm2 = props["E_mean"] * 1e3
    G_kNm2 = E_kNm2 / 16.0
    
    # 3. Anchos tributarios para cargas
    trib_widths = get_tributary_widths_py(pieces, payload.width)
    
    # 4. Parámetros de cargas
    # Carga de viento qe
    qb_dict = {"A": 0.42, "B": 0.45, "C": 0.52}
    qb = qb_dict.get(payload.wind_zone.upper(), 0.42)
    
    aspereza_dict = {
        "I": {"k": 0.15, "L": 0.003, "Z": 1.0},
        "II": {"k": 0.17, "L": 0.01, "Z": 1.0},
        "III": {"k": 0.19, "L": 0.05, "Z": 2.0},
        "IV": {"k": 0.22, "L": 0.3, "Z": 5.0},
        "V": {"k": 0.24, "L": 1.0, "Z": 10.0}
    }
    asp = aspereza_dict.get(payload.terrain_category.upper(), aspereza_dict["IV"])
    k_asp, L_asp, Z_asp = asp["k"], asp["L"], asp["Z"]
    
    z = min(payload.panel_height, payload.building_height)
    F = k_asp * math.log(max(z, Z_asp) / L_asp)
    ce = F * (F + 7.0 * k_asp)
    qe = qb * ce * payload.cp_coefficient # kN/m²
    
    # Sobrecarga horizontal puntual linealizada
    q_live = payload.horizontal_live_load # kN/m
    
    # Carga muerta linealizada superficial
    q_dead = payload.additional_dead_load # kN/m²
    
    # 5. Ejecutar Análisis Matricial 3D para combinaciones ELU y ELS
    # Para ULS analizaremos las combinaciones y guardaremos los peores esfuerzos.
    # En ULS combinaciones:
    # Combo 1: Viento Dominante (1.35 * peso_propio + 1.35 * carga_muerta + 1.5 * viento)
    # Combo 2: Sobrecarga Dominante (1.35 * peso_propio + 1.35 * carga_muerta + 1.5 * live + 1.5 * 0.6 * viento)
    # Combo 3: Gravedad Dominante (1.35 * peso_propio + 1.35 * carga_muerta)
    
    def solve_combination(pw_factor: float, pg_factor: float, live_factor: float) -> Tuple[np.ndarray, List[Dict[str, Any]]]:
        num_dofs = 6 * len(nodes)
        K_global = np.zeros((num_dofs, num_dofs))
        F_global = np.zeros(num_dofs)
        
        # Ensamblaje
        for el in elements:
            parent = next(p for p in pieces if p['id'] == el['parent_id'])
            
            n1_coord = nodes[el['n1']]
            n2_coord = nodes[el['n2']]
            y_mid = (n1_coord[1] + n2_coord[1]) / 2.0
            is_vertical = parent['type'] in ['borde', 'jamba', 'montante-largo', 'montante-corto-sup', 'montante-corto-inf']
            
            # Carga de viento pw usando ancho tributario local en altura
            b_trib = get_element_tributary_width_py(parent['id'], y_mid, pieces, payload.width) if is_vertical else 0.0
            pw = qe * b_trib * pw_factor
            
            # Peso propio
            b_m = parent['b'] / 1000.0
            h_m = parent['h'] / 1000.0
            factor_sec = 2.0 if parent['is_double'] else 1.0
            A_wood = factor_sec * b_m * h_m
            rho = WOOD_DATABASE.get(parent['material'], WOOD_DATABASE["C24"])["rho_mean"]
            wood_sw = A_wood * rho * 9.81 / 1000.0 # kN/m
            
            # Carga muerta
            dead_lin = q_dead * b_trib if is_vertical else 0.0
            pg = (wood_sw + dead_lin) * pg_factor
            
            # E y G específicos del elemento
            el_props = WOOD_DATABASE.get(parent['material'], WOOD_DATABASE["C24"])
            el_E = el_props["E_mean"] * 1e3
            el_G = el_E / 16.0
            
            K_local, F_local, L_e = get_element_matrices_3d(el, nodes, el_E, el_G, pw, pg)
            
            # Matriz de rotación R
            is_el_vertical = abs(n2_coord[0] - n1_coord[0]) < 1e-4
            
            if is_el_vertical:
                R = np.array([
                    [0.0, 1.0, 0.0],
                    [-1.0, 0.0, 0.0],
                    [0.0, 0.0, 1.0]
                ])
            else:
                R = np.eye(3)
                
            T = np.zeros((12, 12))
            T[0:3, 0:3] = R
            T[3:6, 3:6] = R
            T[6:9, 6:9] = R
            T[9:12, 9:12] = R
            
            # Transformar a global
            K_g = T.T @ K_local @ T
            F_g = T.T @ F_local
            
            dofs = [
                6*el['n1'], 6*el['n1']+1, 6*el['n1']+2, 6*el['n1']+3, 6*el['n1']+4, 6*el['n1']+5,
                6*el['n2'], 6*el['n2']+1, 6*el['n2']+2, 6*el['n2']+3, 6*el['n2']+4, 6*el['n2']+5
            ]
            for i in range(12):
                for j in range(12):
                    K_global[dofs[i], dofs[j]] += K_g[i, j]
                F_global[dofs[i]] += F_g[i]
                
        # Carga puntual de sobrecarga Fk (horizontal en Z global) a 1.2m aplicada a todos los montantes que lo crucen
        if abs(live_factor) > 1e-6:
            for p in pieces:
                is_piece_vertical = abs(p['x_start'] - p['x_end']) < 1e-4
                if is_piece_vertical and (p['y_start'] - 1e-4 <= 1.2 <= p['y_end'] + 1e-4):
                    b_trib = get_element_tributary_width_py(p['id'], 1.2, pieces, payload.width)
                    Fk = q_live * b_trib * live_factor
                    
                    # Buscar el nodo a altura Y=1.2m en la vertical de esta pieza
                    x_target = p['x_start']
                    node_12_idx = None
                    for idx, (nx, ny) in enumerate(nodes):
                        if abs(nx - x_target) < 1e-4 and abs(ny - 1.2) < 1e-4:
                            node_12_idx = idx
                            break
                    if node_12_idx is not None:
                        # GDL 2 es UZ global
                        F_global[6 * node_12_idx + 2] += Fk
                        
        # Apoyos
        w_borde = selected_piece['b'] / 1000.0 # usar el ancho de montante
        w_durmiente = payload.sections.durmiente.b / 1000.0
        w_testero = payload.sections.testero.b / 1000.0
        
        x_coords_at_base = [nx for nx, ny in nodes if abs(ny - w_durmiente / 2.0) < 1e-3]
        x_min_base = min(x_coords_at_base) if x_coords_at_base else 0.0
        x_max_base = max(x_coords_at_base) if x_coords_at_base else 0.0
        
        x_coords_at_top = [nx for nx, ny in nodes if abs(ny - (payload.height - w_testero / 2.0)) < 1e-3]
        x_min_top = min(x_coords_at_top) if x_coords_at_top else 0.0
        x_max_top = max(x_coords_at_top) if x_coords_at_top else 0.0

        restricted_dofs = []
        for idx, (nx, ny) in enumerate(nodes):
            if abs(ny - w_durmiente / 2.0) < 1e-3:
                # Restringir UX, UY, UZ sólo en el inicio y fin del durmiente
                if abs(nx - x_min_base) < 1e-3 or abs(nx - x_max_base) < 1e-3:
                    restricted_dofs.extend([6 * idx + 0, 6 * idx + 1, 6 * idx + 2])
            if abs(ny - (payload.height - w_testero / 2.0)) < 1e-3:
                # Restringir UX, UZ sólo en el inicio y fin del testero
                if abs(nx - x_min_top) < 1e-3 or abs(nx - x_max_top) < 1e-3:
                    restricted_dofs.extend([6 * idx + 0, 6 * idx + 2])

            
        # Pequeño resorte elástico estabilizador global para evitar singularidad en giros libres
        for i in range(num_dofs):
            K_global[i, i] += 1e-9
            
        # Imponer coacciones
        for dof in restricted_dofs:
            K_global[dof, :] = 0.0
            K_global[:, dof] = 0.0
            K_global[dof, dof] = 1.0
            F_global[dof] = 0.0
            
        displacements = np.linalg.solve(K_global, F_global)
        return displacements, elements
    
    # 6. Ejecutar combinaciones ELU
    # ELU 1: Viento dominante
    U_elu1, _ = solve_combination(pw_factor=1.5, pg_factor=1.35, live_factor=0.0)
    # ELU 2: Sobrecarga dominante
    U_elu2, _ = solve_combination(pw_factor=1.5*0.6, pg_factor=1.35, live_factor=1.5)
    # ELU 3: Solo permanente
    U_elu3, _ = solve_combination(pw_factor=0.0, pg_factor=1.35, live_factor=0.0)
    
    # 7. Ejecutar combinaciones ELS
    # ELS viento solo
    U_els_wind, _ = solve_combination(pw_factor=1.0, pg_factor=0.0, live_factor=0.0)
    # ELS sobrecarga sola
    U_els_live, _ = solve_combination(pw_factor=0.0, pg_factor=0.0, live_factor=1.0)
    # ELS combo característica (máximo de las dos combinaciones de viento y sobrecarga)
    U_els_combo1, _ = solve_combination(pw_factor=1.0, pg_factor=0.0, live_factor=0.6)
    U_els_combo2, _ = solve_combination(pw_factor=0.6, pg_factor=0.0, live_factor=1.0)
    
    # 8. Extraer esfuerzos y deflexiones de la pieza seleccionada
    # Encontramos los sub-elementos que pertenecen a payload.selected_piece_id
    parent_id = selected_piece['id']
    piece_elements = [el for el in elements if el['parent_id'] == parent_id]
    
    # Clasificación de orientación
    is_vertical = abs(selected_piece['x_start'] - selected_piece['x_end']) < 1e-4
    if is_vertical:
        piece_elements.sort(key=lambda el: nodes[el['n1']][1]) # ordenar de abajo a arriba
    else:
        piece_elements.sort(key=lambda el: nodes[el['n1']][0]) # ordenar de izquierda a derecha
        
    def extract_element_diagrams(U_glob: np.ndarray, pw_factor: float, pg_factor: float) -> Dict[str, Any]:
        results_coords = []
        results_M = []
        results_V = []
        results_N = []
        results_defl = []
        
        for el in piece_elements:
            n1_coord = nodes[el['n1']]
            n2_coord = nodes[el['n2']]
            
            coord_start = n1_coord[1] if is_vertical else n1_coord[0]
            coord_end = n2_coord[1] if is_vertical else n2_coord[0]
            L_e = coord_end - coord_start
            
            dofs = [
                6*el['n1'], 6*el['n1']+1, 6*el['n1']+2, 6*el['n1']+3, 6*el['n1']+4, 6*el['n1']+5,
                6*el['n2'], 6*el['n2']+1, 6*el['n2']+2, 6*el['n2']+3, 6*el['n2']+4, 6*el['n2']+5
            ]
            U_e = U_glob[dofs]
            
            # Rotación local
            if is_vertical:
                R = np.array([
                    [0.0, 1.0, 0.0],
                    [-1.0, 0.0, 0.0],
                    [0.0, 0.0, 1.0]
                ])
            else:
                R = np.eye(3)
                
            T = np.zeros((12, 12))
            T[0:3, 0:3] = R
            T[3:6, 3:6] = R
            T[6:9, 6:9] = R
            T[9:12, 9:12] = R
            
            u_e = T @ U_e
            
            # Reconstrucción de GDLs liberados (u_c)
            releases = []
            if el['release_n1']:
                releases.extend([4, 5])
            if el['release_n2']:
                releases.extend([10, 11])
                
            u_local = np.copy(u_e)
            
            # Obtener matrices locales
            # Calculamos las cargas de viento y peso específicas de este elemento usando el ancho tributario local en altura
            b_trib = get_element_tributary_width_py(parent_id, (n1_coord[1] + n2_coord[1]) / 2.0, pieces, payload.width) if is_vertical else 0.0
            
            pw = qe * b_trib * pw_factor
            
            b_m = el['b'] / 1000.0
            h_m = el['h'] / 1000.0
            factor_sec = 2.0 if el['is_double'] else 1.0
            rho = WOOD_DATABASE.get(el['material'], WOOD_DATABASE["C24"])["rho_mean"]
            wood_sw = (factor_sec * b_m * h_m) * rho * 9.81 / 1000.0
            dead_lin = q_dead * b_trib if is_vertical else 0.0
            pg = (wood_sw + dead_lin) * pg_factor
            
            el_props = WOOD_DATABASE.get(el['material'], WOOD_DATABASE["C24"])
            el_E = el_props["E_mean"] * 1e3
            el_G = el_E / 16.0
            
            K_local, F_local, _ = get_element_matrices_3d(el, nodes, el_E, el_G, pw, pg)
            
            if releases:
                c = list(releases)
                r = [i for i in range(12) if i not in c]
                
                K_cc = K_local[c, :][:, c]
                K_cr = K_local[c, :][:, r]
                
                u_r = u_e[r]
                # Resolver u_c = inv(K_cc) * (F_local_c - K_cr * u_r)
                u_c = np.linalg.inv(K_cc) @ (F_local[c] - K_cr @ u_r)
                u_local[c] = u_c
                
            # Calcular fuerzas de extremo f_nodal
            f_nodal = K_local @ u_local - F_local
            
            # Cargas locales
            w_z = pw
            w_x = -pg if is_vertical else 0.0
            w_y = 0.0 if is_vertical else -pg
            
            # Evaluación a lo largo de este sub-elemento
            eval_pts = np.linspace(0, L_e, 50)
            for x in eval_pts:
                glob_coord = coord_start + x
                results_coords.append(glob_coord)
                
                # Fuerzas internas
                # N(x) = -f_nodal[0] - w_x * x
                N_x = -f_nodal[0] - w_x * x
                results_N.append(N_x)
                
                # V_y(x) = -f_nodal[1] - w_y * x
                V_y_x = -f_nodal[1] - w_y * x
                
                # M_z(x) = -f_nodal[5] - f_nodal[1] * x - 0.5 * w_y * x**2 (momento en el plano)
                M_z_x = -f_nodal[5] - f_nodal[1] * x - 0.5 * w_y * x**2
                
                # V_z(x) = -f_nodal[2] - w_z * x (cortante fuera de plano)
                V_z_x = -f_nodal[2] - w_z * x
                results_V.append(V_z_x)
                
                # M_y(x) = -f_nodal[4] - f_nodal[2] * x - 0.5 * w_z * x**2 (momento fuera del plano)
                M_y_x = -f_nodal[4] - f_nodal[2] * x - 0.5 * w_z * x**2
                results_M.append(M_y_x)
                
                # Deflexión fuera del plano v_z (local z)
                xi = x / L_e
                n1_val = 1.0 - 3.0 * xi**2 + 2.0 * xi**3
                n2_val = L_e * (xi - 2.0 * xi**2 + xi**3)
                n3_val = 3.0 * xi**2 - 2.0 * xi**3
                n4_val = L_e * (xi**3 - xi**2)
                
                I_y_el = factor_sec * (b_m * h_m**3) / 12.0
                v_part = (w_z * L_e**4) / (24.0 * el_E * I_y_el) * (xi**2 * (1.0 - xi)**2)
                
                # GDLs de deflexión local z: 2 (uz1), 4 (theta_y1), 8 (uz2), 10 (theta_y2)
                uz1, ty1 = u_local[2], u_local[4]
                uz2, ty2 = u_local[8], u_local[10]
                
                v_z = n1_val * uz1 - n2_val * ty1 + n3_val * uz2 - n4_val * ty2 + v_part
                
                # La deflexión out-of-plane es v_z
                results_defl.append(v_z)
                
        return {
            "diagram_y": results_coords,
            "diagram_M": results_M,
            "diagram_V": results_V,
            "diagram_N": results_N,
            "diagram_defl": results_defl
        }
        
    # Extraer combinación crítica ELU (Gobernada por mayor momento M_y)
    diag_elu1 = extract_element_diagrams(U_elu1, pw_factor=1.5, pg_factor=1.35)
    diag_elu2 = extract_element_diagrams(U_elu2, pw_factor=1.5*0.6, pg_factor=1.35)
    diag_elu3 = extract_element_diagrams(U_elu3, pw_factor=0.0, pg_factor=1.35)
    
    mom_max_1 = np.max(np.abs(diag_elu1["diagram_M"]))
    mom_max_2 = np.max(np.abs(diag_elu2["diagram_M"]))
    mom_max_3 = np.max(np.abs(diag_elu3["diagram_M"]))
    
    max_moment_val = max(mom_max_1, mom_max_2, mom_max_3)
    if max_moment_val == mom_max_1:
        gov_elu_diag = diag_elu1
        U_elu_gov = U_elu1
        pw_factor_elu = 1.5
        pg_factor_elu = 1.35
        live_factor_elu = 0.0
    elif max_moment_val == mom_max_2:
        gov_elu_diag = diag_elu2
        U_elu_gov = U_elu2
        pw_factor_elu = 1.5 * 0.6
        pg_factor_elu = 1.35
        live_factor_elu = 1.5
    else:
        gov_elu_diag = diag_elu3
        U_elu_gov = U_elu3
        pw_factor_elu = 0.0
        pg_factor_elu = 1.35
        live_factor_elu = 0.0
        
    # Extraer ELS (deformaciones)
    diag_els_wind = extract_element_diagrams(U_els_wind, pw_factor=1.0, pg_factor=0.0)
    diag_els_live = extract_element_diagrams(U_els_live, pw_factor=0.0, pg_factor=0.0)
    
    diag_els_combo1 = extract_element_diagrams(U_els_combo1, pw_factor=1.0, pg_factor=0.0)
    diag_els_combo2 = extract_element_diagrams(U_els_combo2, pw_factor=0.6, pg_factor=0.0)
    
    max_defl_wind = float(np.max(np.abs(diag_els_wind["diagram_defl"]))) * 1000.0 # en mm
    max_defl_live = float(np.max(np.abs(diag_els_live["diagram_defl"]))) * 1000.0 # en mm
    
    combo1_defl = np.max(np.abs(diag_els_combo1["diagram_defl"]))
    combo2_defl = np.max(np.abs(diag_els_combo2["diagram_defl"]))
    
    max_defl_combo = float(max(combo1_defl, combo2_defl)) * 1000.0 # en mm
    if combo1_defl >= combo2_defl:
        gov_els_diag = diag_els_combo1
        U_els_gov = U_els_combo1
        pw_factor_els = 1.0
        pg_factor_els = 0.0
        live_factor_els = 0.6
    else:
        gov_els_diag = diag_els_combo2
        U_els_gov = U_els_combo2
        pw_factor_els = 0.6
        pg_factor_els = 0.0
        live_factor_els = 1.0
        
    # Esfuerzos máximos en absoluto
    max_moment = float(np.max(np.abs(gov_elu_diag["diagram_M"])))
    max_shear = float(np.max(np.abs(gov_elu_diag["diagram_V"])))
    max_axial = float(np.max(np.abs(gov_elu_diag["diagram_N"])))
    
    # Cargas lineales para el elemento seleccionado (para reporte)
    selected_b_trib = trib_widths.get(selected_piece['id'], 0.6)
    pw_selected = qe * selected_b_trib
    
    b_m = selected_piece['b'] / 1000.0
    h_m = selected_piece['h'] / 1000.0
    factor_sec = 2.0 if selected_piece['is_double'] else 1.0
    A_selected = factor_sec * b_m * h_m
    rho_selected = WOOD_DATABASE.get(selected_piece['material'], WOOD_DATABASE["C24"])["rho_mean"]
    wood_weight = A_selected * rho_selected * 9.81 / 1000.0
    dead_load_lin = q_dead * selected_b_trib
    
    Fk_selected = q_live * selected_b_trib
    
    # Convertir deflexión del diagrama a mm
    diagram_defl_mm = [d * 1000.0 for d in gov_els_diag["diagram_defl"]]
    
    # Función interna para extraer resultados de cualquier pieza física de la fachada
    def extract_piece_results(U_glob_elu: np.ndarray, U_glob_els: np.ndarray, p: Dict[str, Any],
                              pw_f_elu: float, pg_f_elu: float, live_f_elu: float,
                              pw_f_els: float, pg_f_els: float, live_f_els: float) -> Dict[str, Any]:
        p_id = p['id']
        p_elements = [el for el in elements if el['parent_id'] == p_id]
        
        is_vert = abs(p['x_start'] - p['x_end']) < 1e-4
        if is_vert:
            p_elements.sort(key=lambda el: nodes[el['n1']][1])
        else:
            p_elements.sort(key=lambda el: nodes[el['n1']][0])
            
        results_x = []
        results_y = []
        results_z = []
        results_dx = []
        results_dy = []
        results_dz = []
        results_M = []
        results_V = []
        
        for el in p_elements:
            n1_coord = nodes[el['n1']]
            n2_coord = nodes[el['n2']]
            
            coord_start = n1_coord[1] if is_vert else n1_coord[0]
            coord_end = n2_coord[1] if is_vert else n2_coord[0]
            L_e = coord_end - coord_start
            if L_e < 1e-5:
                L_e = 1e-5
                
            dofs = [
                6*el['n1'], 6*el['n1']+1, 6*el['n1']+2, 6*el['n1']+3, 6*el['n1']+4, 6*el['n1']+5,
                6*el['n2'], 6*el['n2']+1, 6*el['n2']+2, 6*el['n2']+3, 6*el['n2']+4, 6*el['n2']+5
            ]
            
            U_e_elu = U_glob_elu[dofs]
            U_e_els = U_glob_els[dofs]
            
            if is_vert:
                R = np.array([
                    [0.0, 1.0, 0.0],
                    [-1.0, 0.0, 0.0],
                    [0.0, 0.0, 1.0]
                ])
            else:
                R = np.eye(3)
                
            T = np.zeros((12, 12))
            T[0:3, 0:3] = R
            T[3:6, 3:6] = R
            T[6:9, 6:9] = R
            T[9:12, 9:12] = R
            
            u_e_elu = T @ U_e_elu
            u_e_els = T @ U_e_els
            
            releases = []
            if el['release_n1']:
                releases.extend([4, 5])
            if el['release_n2']:
                releases.extend([10, 11])
                
            u_local_elu = np.copy(u_e_elu)
            u_local_els = np.copy(u_e_els)
            
            b_trib = get_element_tributary_width_py(p_id, (n1_coord[1] + n2_coord[1]) / 2.0, pieces, payload.width) if is_vert else 0.0
            pw_elu = qe * b_trib * pw_f_elu if is_vert else 0.0
            
            b_m = el['b'] / 1000.0
            h_m = el['h'] / 1000.0
            factor_sec = 2.0 if el['is_double'] else 1.0
            rho = WOOD_DATABASE.get(el['material'], WOOD_DATABASE["C24"])["rho_mean"]
            wood_sw = (factor_sec * b_m * h_m) * rho * 9.81 / 1000.0
            dead_lin = q_dead * b_trib if is_vert else 0.0
            pg_elu = (wood_sw + dead_lin) * pg_f_elu
            
            pw_els = qe * b_trib * pw_f_els if is_vert else 0.0
            pg_els = (wood_sw + dead_lin) * pg_f_els
            
            el_props = WOOD_DATABASE.get(el['material'], WOOD_DATABASE["C24"])
            el_E = el_props["E_mean"] * 1e3
            el_G = el_E / 16.0
            
            K_local_elu, F_local_elu, _ = get_element_matrices_3d(el, nodes, el_E, el_G, pw_elu, pg_elu)
            K_local_els, F_local_els, _ = get_element_matrices_3d(el, nodes, el_E, el_G, pw_els, pg_els)
            
            if releases:
                c = list(releases)
                r = [i for i in range(12) if i not in c]
                
                K_cc_elu = K_local_elu[c, :][:, c]
                K_cr_elu = K_local_elu[c, :][:, r]
                u_r_elu = u_e_elu[r]
                u_c_elu = np.linalg.inv(K_cc_elu) @ (F_local_elu[c] - K_cr_elu @ u_r_elu)
                u_local_elu[c] = u_c_elu
                
                K_cc_els = K_local_els[c, :][:, c]
                K_cr_els = K_local_els[c, :][:, r]
                u_r_els = u_e_els[r]
                u_c_els = np.linalg.inv(K_cc_els) @ (F_local_els[c] - K_cr_els @ u_r_els)
                u_local_els[c] = u_c_els
                
            f_nodal_elu = K_local_elu @ u_local_elu - F_local_elu
            
            w_z_elu = pw_elu
            w_y_els = 0.0 if is_vert else -pg_els
            
            w_z_els = pw_els
            
            # 15 puntos de evaluación por sub-elemento
            eval_pts = np.linspace(0, L_e, 15)
            for x_val in eval_pts:
                if is_vert:
                    gx = n1_coord[0]
                    gy = n1_coord[1] + x_val
                    gz = 0.0
                else:
                    gx = n1_coord[0] + x_val
                    gy = n1_coord[1]
                    gz = 0.0
                    
                results_x.append(gx)
                results_y.append(gy)
                results_z.append(gz)
                
                M_y_x = -f_nodal_elu[4] - f_nodal_elu[2] * x_val - 0.5 * w_z_elu * x_val**2
                V_z_x = -f_nodal_elu[2] - w_z_elu * x_val
                results_M.append(M_y_x)
                results_V.append(V_z_x)

                
                xi = x_val / L_e
                n1_val = 1.0 - 3.0 * xi**2 + 2.0 * xi**3
                n2_val = L_e * (xi - 2.0 * xi**2 + xi**3)
                n3_val = 3.0 * xi**2 - 2.0 * xi**3
                n4_val = L_e * (xi**3 - xi**2)
                
                u_local_x = (1.0 - xi) * u_local_els[0] + xi * u_local_els[6]
                
                I_z_el = factor_sec * (h_m * b_m**3) / 12.0
                v_part_y = (w_y_els * L_e**4) / (24.0 * el_E * I_z_el) * (xi**2 * (1.0 - xi)**2) if abs(w_y_els) > 1e-6 else 0.0
                uy1, tz1 = u_local_els[1], u_local_els[5]
                uy2, tz2 = u_local_els[7], u_local_els[11]
                u_local_y = n1_val * uy1 + n2_val * tz1 + n3_val * uy2 + n4_val * tz2 + v_part_y
                
                I_y_el = factor_sec * (b_m * h_m**3) / 12.0
                v_part_z = (w_z_els * L_e**4) / (24.0 * el_E * I_y_el) * (xi**2 * (1.0 - xi)**2) if abs(w_z_els) > 1e-6 else 0.0
                uz1, ty1 = u_local_els[2], u_local_els[4]
                uz2, ty2 = u_local_els[8], u_local_els[10]
                u_local_z = n1_val * uz1 - n2_val * ty1 + n3_val * uz2 - n4_val * ty2 + v_part_z
                
                if is_vert:
                    dx_g = -u_local_y
                    dy_g = u_local_x
                    dz_g = u_local_z
                else:
                    dx_g = u_local_x
                    dy_g = u_local_y
                    dz_g = u_local_z
                    
                results_dx.append(dx_g * 1000.0) # mm
                results_dy.append(dy_g * 1000.0) # mm
                results_dz.append(dz_g * 1000.0) # mm
                
        return {
            "diagram_x": results_x,
            "diagram_y": results_y,
            "diagram_z": results_z,
            "diagram_dx": results_dx,
            "diagram_dy": results_dy,
            "diagram_dz": results_dz,
            "diagram_M": results_M,
            "diagram_V": results_V
        }

    all_pieces_data = {}
    for p in pieces:
        all_pieces_data[p['id']] = extract_piece_results(
            U_elu_gov, U_els_gov, p,
            pw_factor_elu, pg_factor_elu, live_factor_elu,
            pw_factor_els, pg_factor_els, live_factor_els
        )
        
    return {
        "wind_pressure_qe": qe,
        "wind_linear_load_pw": pw_selected,
        "wood_weight_lineal": wood_weight,
        "dead_load_lineal": dead_load_lin,
        "horizontal_point_load_fk": Fk_selected,
        
        "max_moment": max_moment,
        "max_shear": max_shear,
        "max_axial": max_axial,
        
        "max_defl_wind": max_defl_wind,
        "max_defl_live": max_defl_live,
        "max_defl_combo": max_defl_combo,
        
        "diagram_y": gov_elu_diag["diagram_y"],
        "diagram_M": gov_elu_diag["diagram_M"],
        "diagram_V": gov_elu_diag["diagram_V"],
        "diagram_defl": diagram_defl_mm,
        "all_pieces_results": all_pieces_data
    }

