from pydantic import BaseModel, Field
from typing import Dict, Any, List

class OpeningSchema(BaseModel):
    id: str
    type: str  # 'ventana' o 'puerta'
    x: float
    y: float
    w: float
    h: float

class SectionConfigSchema(BaseModel):
    b: float
    h: float
    material: str
    isDouble: bool = False

class SectionsSchema(BaseModel):
    durmiente: SectionConfigSchema
    testero: SectionConfigSchema
    jamba: SectionConfigSchema
    dintel: SectionConfigSchema
    alfeizar: SectionConfigSchema
    largo: SectionConfigSchema
    corto: SectionConfigSchema

class FacadeInput(BaseModel):
    # Geometría de Fachada Completa
    width: float = Field(..., description="Ancho total del panel en metros", gt=0)
    height: float = Field(..., description="Alto total del panel en metros", gt=0)
    max_spacing: float = Field(0.6, description="Separación máxima entre montantes en metros", gt=0)
    invert_spacing: bool = Field(False, description="Invertir modulación (derecha a izquierda)")
    openings: List[OpeningSchema] = Field(default_factory=list, description="Lista de aberturas")
    sections: SectionsSchema = Field(..., description="Configuraciones de sección")
    selected_piece_id: str = Field(..., description="ID de la pieza seleccionada para análisis")
    
    # Parámetros para Viento (CTE DB-SE-AE)
    wind_zone: str = Field("A", description="Zona eólica (A, B, C)")
    building_height: float = Field(10.0, description="Altura total del edificio en metros (z)", gt=0)
    panel_height: float = Field(3.0, description="Altura a la que se encuentra el panel analizado en metros", ge=0)
    terrain_category: str = Field("IV", description="Grado de aspereza del entorno (I a V)")
    cp_coefficient: float = Field(0.8, description="Coeficiente de presión eólico (cp)")
    
    # Cargas Adicionales
    additional_dead_load: float = Field(0.5, description="Carga muerta superficial adicional en kN/m²", ge=0)
    horizontal_live_load: float = Field(1.0, description="Sobrecarga horizontal a 1.2m de altura en kN/m", ge=0)
    
    # Clase de servicio
    service_class: int = Field(1, description="Clase de servicio (1 o 2)")

class CheckResult(BaseModel):
    ratio: float = Field(..., description="Ratio de aprovechamiento (esfuerzo/resistencia)")
    limit: float = Field(..., description="Límite máximo de diseño")
    actual_value: float = Field(..., description="Valor calculado del esfuerzo o deformación")
    design_value: float = Field(..., description="Valor resistente de diseño o flecha límite admisible")
    status: str = Field(..., description="Estado de la comprobación (PASS o FAIL)")

class FacadeOutput(BaseModel):
    # Cargas calculadas
    wind_pressure_qe: float = Field(..., description="Presión eólica de viento qe en kN/m²")
    wind_linear_load_pw: float = Field(..., description="Carga lineal de viento pw en kN/m")
    wood_weight_lineal: float = Field(..., description="Peso propio lineal del montante en kN/m")
    dead_load_lineal: float = Field(..., description="Carga muerta lineal en kN/m")
    horizontal_point_load_fk: float = Field(..., description="Carga puntual horizontal de sobrecarga Fk en kN")
    
    # Esfuerzos máximos obtenidos en ELU (ULS)
    max_moment: float = Field(..., description="Momento flector máximo en kNm")
    max_shear: float = Field(..., description="Esfuerzo cortante máximo en kN")
    max_axial: float = Field(..., description="Esfuerzo axil máximo en kN")
    
    # Deflexiones máximas obtenidas en ELS (SLS)
    max_deflection_inst: float = Field(..., description="Flecha instantánea máxima en mm")
    max_deflection_fin: float = Field(..., description="Flecha final neta máxima en mm")
    
    # Resultados detallados de las comprobaciones
    checks: Dict[str, CheckResult] = Field(..., description="Detalle de las comprobaciones")
    overall_status: str = Field(..., description="Resultado general de la comprobación (PASS o FAIL)")
    
    # Vectores para diagramas continuos
    diagram_y: List[float] = Field(..., description="Coordenadas Y o longitudinales para graficar diagramas")
    diagram_M: List[float] = Field(..., description="Valores de momento flector a lo largo del elemento")
    diagram_V: List[float] = Field(..., description="Valores de esfuerzo cortante a lo largo del elemento")
    diagram_defl: List[float] = Field(..., description="Valores de deflexión transversal a lo largo del elemento")
    all_pieces_results: Dict[str, Any] = Field(default=None, description="Resultados para todas las piezas de la estructura")


