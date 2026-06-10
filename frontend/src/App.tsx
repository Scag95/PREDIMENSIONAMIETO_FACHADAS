import { useState, useEffect } from 'react';
import { 
  Calculator, 
  Layers, 
  Plus, 
  Trash2, 
  AlertTriangle,
  Maximize2,
  FolderTree,
  Activity,
  TrendingUp,
  Settings
} from 'lucide-react';

interface Opening {
  id: string;
  type: 'ventana' | 'puerta';
  x: number;  // POS.X (m)
  y: number;  // POS.Y (m) - para puertas es 0
  w: number;  // ancho (m)
  h: number;  // alto (m)
}

interface SectionConfig {
  b: number; // ancho en mm
  h: number; // canto en mm
  material: string; // C18, C24, C30, etc.
  isDouble?: boolean;
}

interface Sections {
  durmiente: SectionConfig;
  testero: SectionConfig;
  jamba: SectionConfig; // Montante de hueco
  dintel: SectionConfig;
  alfeizar: SectionConfig;
  largo: SectionConfig; // Montante largo
  corto: SectionConfig; // Montante corto
}

interface FramingPiece {
  id: string;
  type: 'durmiente' | 'testero' | 'jamba' | 'dintel' | 'alfeizar' | 'montante-largo' | 'montante-corto-inf' | 'montante-corto-sup' | 'borde';
  name: string;
  x: number;  // coord X de inicio (m)
  y: number;  // coord Y de inicio (m)
  w: number;  // ancho de la pieza en el dibujo (m)
  h: number;  // alto/largo de la pieza (m)
  length: number; // longitud de corte (m)
  sec_b: number;  // sección b en mm
  sec_h: number;  // sección h en mm
}

interface PanelState {
  width: number;
  height: number;
  maxSpacing: number;
  invertSpacing: boolean;
  openings: Opening[];
  sections: Sections;
}

interface Point2D {
  x: number;
  y: number;
}

interface Point3D {
  x: number;
  y: number;
  z: number;
}

interface Face3D {
  vertices: Point2D[];
  z_rot: number; // Z rotado para pintores
  shading: number; // Multiplicador de brillo
  type: 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';
}

const svgWidth = 800;
const svgHeight = 600;
const padding = 50;

function App() {
  // 1. Estados de edición (Borradores / Drafts)
  const [draftWidth, setDraftWidth] = useState<number>(5.0);
  const [draftHeight, setDraftHeight] = useState<number>(3.0);
  const [draftMaxSpacing, setDraftMaxSpacing] = useState<number>(0.6); // d max 625mm
  const [draftInvertSpacing, setDraftInvertSpacing] = useState<boolean>(false);
  const [draftOpenings, setDraftOpenings] = useState<Opening[]>([
    { id: '1', type: 'ventana', x: 1.2, y: 1.0, w: 1.2, h: 1.2 },
    { id: '2', type: 'ventana', x: 3.2, y: 1.0, w: 1.0, h: 1.2 }
  ]);
  const [draftSections, setDraftSections] = useState<Sections>({
    durmiente: { b: 90, h: 140, material: 'C24', isDouble: false },
    testero: { b: 90, h: 140, material: 'C24', isDouble: false },
    jamba: { b: 90, h: 140, material: 'C24', isDouble: false },
    dintel: { b: 90, h: 140, material: 'C24', isDouble: false },
    alfeizar: { b: 90, h: 140, material: 'C24', isDouble: false },
    largo: { b: 90, h: 140, material: 'C24', isDouble: false },
    corto: { b: 90, h: 140, material: 'C24', isDouble: false }
  });

  // Controles de Cámara 3D (modificables con el ratón)
  const [rotX, setRotX] = useState<number>(15); // inclinación vertical (grados)
  const [rotY, setRotY] = useState<number>(-20); // rotación horizontal (grados)
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number; rotX: number; rotY: number; panX: number; panY: number }>({ x: 0, y: 0, rotX: 0, rotY: 0, panX: 0, panY: 0 });
  const [modelMode, setModelMode] = useState<'solid' | 'wireframe'>('solid');

  // 2. Estado Activo (el que se renderiza y evalúa)
  const [activePanel, setActivePanel] = useState<PanelState>({
    width: 5.0,
    height: 3.0,
    maxSpacing: 0.6,
    invertSpacing: false,
    openings: [
      { id: '1', type: 'ventana', x: 1.2, y: 1.0, w: 1.2, h: 1.2 },
      { id: '2', type: 'ventana', x: 3.2, y: 1.0, w: 1.0, h: 1.2 }
    ],
    sections: {
      durmiente: { b: 90, h: 140, material: 'C24', isDouble: false },
      testero: { b: 90, h: 140, material: 'C24', isDouble: false },
      jamba: { b: 90, h: 140, material: 'C24', isDouble: false },
      dintel: { b: 90, h: 140, material: 'C24', isDouble: false },
      alfeizar: { b: 90, h: 140, material: 'C24', isDouble: false },
      largo: { b: 90, h: 140, material: 'C24', isDouble: false },
      corto: { b: 90, h: 140, material: 'C24', isDouble: false }
    }
  });

  // 3. Estados de la Interfaz
  const [framingPieces, setFramingPieces] = useState<FramingPiece[]>([]);
  const [hoveredPiece, setHoveredPiece] = useState<FramingPiece | null>(null);
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [activeFormTab, setActiveFormTab] = useState<'dimensions' | 'openings'>('dimensions');
  const [sidebarExpanded, setSidebarExpanded] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'geometria' | 'secciones' | 'cargas' | 'resultados' | 'ajustes'>('geometria');

  // Dicionarios y auxiliares para viento CTE
  const qbDict: Record<string, number> = {
    A: 0.42,
    B: 0.45,
    C: 0.52
  };
  const asperezaDict: Record<string, { k: number; L: number; Z: number }> = {
    I: { k: 0.156, L: 0.003, Z: 1.0 },
    II: { k: 0.17, L: 0.01, Z: 2.0 },
    III: { k: 0.19, L: 0.05, Z: 5.0 },
    IV: { k: 0.22, L: 0.2, Z: 8.0 },
    V: { k: 0.24, L: 1.0, Z: 16.0 }
  };
  const getWindParamsForZ = (zVal: number) => {
    const qb = qbDict[windZone] || 0.42;
    const asp = asperezaDict[terrainCategory] || asperezaDict.IV;
    const { k: k_kr, L: z0, Z: zmin } = asp;
    const zClamped = Math.max(0, Math.min(buildingHeight, zVal));
    const F = k_kr * Math.log(Math.max(zClamped, zmin) / z0);
    const ce = F * (F + 7 * k_kr);
    const qe = qb * ce * cpCoefficient;
    return { qb, k_kr, z0, zmin, F, ce, qe };
  };

  // Parámetros de Cargas e Ingeniería
  const [windZone, setWindZone] = useState<string>("A");
  const [buildingHeight, setBuildingHeight] = useState<number>(10.0);
  const [terrainCategory, setTerrainCategory] = useState<string>("IV");
  const [cpCoefficient, setCpCoefficient] = useState<number>(0.8);
  const [additionalDeadLoad, setAdditionalDeadLoad] = useState<number>(0.5);
  const [horizontalLiveLoad, setHorizontalLiveLoad] = useState<number>(1.0);
  const [serviceClass, setServiceClass] = useState<number>(1);

  // Estados de cálculo
  const [calcResult, setCalcResult] = useState<any | null>(null);

  // Estados para Zoom, Pan y Menú Contextual 3D
  const [userZoom, setUserZoom] = useState<number>(1.0);
  const [panOffset, setPanOffset] = useState<{ x: number, y: number }>({ x: 0, y: 0 });
  const [contextMenu, setContextMenu] = useState<{ show: boolean, x: number, y: number, pieceId: string | null }>({
    show: false,
    x: 0,
    y: 0,
    pieceId: null
  });

  const [diagramCursorX, setDiagramCursorX] = useState<number | null>(null);

  // Pestañas de diagramas y vistas
  const [activeGraphTab, setActiveGraphTab] = useState<string>('3d');
  const [openDiagramTabs, setOpenDiagramTabs] = useState<string[]>([]);

  // Parámetros de viento y sub-pestañas
  const [panelHeight, setPanelHeight] = useState<number>(3.0);
  const [storyHeight, setStoryHeight] = useState<number>(3.1);
  const [cargasSubTab, setCargasSubTab] = useState<'generales' | 'viento'>('generales');
  const [isCalculating, setIsCalculating] = useState<boolean>(false);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [showDeformed, setShowDeformed] = useState<boolean>(false);
  const [showMoments, setShowMoments] = useState<boolean>(false);
  const [showShear, setShowShear] = useState<boolean>(false);
  const [displacementScale, setDisplacementScale] = useState<number>(100);
  const [showWindLoads, setShowWindLoads] = useState<boolean>(false);
  const [showGravityLoads, setShowGravityLoads] = useState<boolean>(false);
  const [showLiveLoad, setShowLiveLoad] = useState<boolean>(false);


  // Generar panel al presionar el botón "Generar Panel" o al montar
  const handleGeneratePanel = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    
    const err = validateOpenings(draftWidth, draftHeight, draftOpenings, draftSections);
    setValidationError(err);

    if (!err) {
      const newActiveState: PanelState = {
        width: draftWidth,
        height: draftHeight,
        maxSpacing: draftMaxSpacing,
        invertSpacing: draftInvertSpacing,
        openings: JSON.parse(JSON.stringify(draftOpenings)),
        sections: JSON.parse(JSON.stringify(draftSections))
      };
      setActivePanel(newActiveState);
      setSelectedPieceId(null);
    }
  };

  useEffect(() => {
    generateFramingLayout(activePanel);
  }, [activePanel]);

  useEffect(() => {
    const handleGlobalClick = () => {
      setContextMenu(prev => prev.show ? { ...prev, show: false } : prev);
    };
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, []);

  // Limpiar resultados al cambiar la selección (deshabilitado para retener diagramas 3D globales al seleccionar)
  // useEffect(() => {
  //   setCalcResult(null);
  //   setCalcError(null);
  // }, [selectedPieceId]);


  // Obtener ancho tributario del montante seleccionado
  const getTributaryWidth = (piece: FramingPiece, allPieces: FramingPiece[], panelWidth: number): number => {
    if (piece.type === 'durmiente' || piece.type === 'testero' || piece.type === 'dintel' || piece.type === 'alfeizar') {
      return 0;
    }

    const isShort = piece.type.startsWith('montante-corto');
    const verticalPieces = allPieces.filter(p => {
      if (p.type === 'durmiente' || p.type === 'testero' || p.type === 'dintel' || p.type === 'alfeizar') return false;
      const pIsShort = p.type.startsWith('montante-corto');
      return isShort === pIsShort;
    });

    verticalPieces.sort((a, b) => a.x - b.x);

    const idx = verticalPieces.findIndex(p => p.id === piece.id);
    if (idx === -1) return 0;

    let x_left = 0;
    let x_right = panelWidth;

    if (idx > 0) {
      const leftPiece = verticalPieces[idx - 1];
      x_left = leftPiece.x + leftPiece.w / 2;
    } else {
      x_left = 0;
    }

    if (idx < verticalPieces.length - 1) {
      const rightPiece = verticalPieces[idx + 1];
      x_right = rightPiece.x + rightPiece.w / 2;
    } else {
      x_right = panelWidth;
    }

    const center_curr = piece.x + piece.w / 2;
    const d_left = center_curr - x_left;
    const d_right = x_right - center_curr;

    return d_left + d_right;
  };

  const handleExecuteCalculation = async () => {
    if (!selectedPieceId) return;
    const piece = framingPieces.find(p => p.id === selectedPieceId);
    if (!piece) return;

    const isVertical = ['montante-largo', 'borde', 'jamba', 'montante-corto-sup', 'montante-corto-inf'].includes(piece.type);
    if (!isVertical) {
      setCalcError("El elemento seleccionado no es un montante vertical de soporte.");
      return;
    }

    setIsCalculating(true);
    setCalcError(null);

    const payload = {
      width: activePanel.width,
      height: activePanel.height,
      max_spacing: activePanel.maxSpacing,
      invert_spacing: activePanel.invertSpacing,
      openings: activePanel.openings,
      sections: activePanel.sections,
      selected_piece_id: selectedPieceId,
      wind_zone: windZone,
      building_height: buildingHeight,
      terrain_category: terrainCategory,
      cp_coefficient: cpCoefficient,
      additional_dead_load: additionalDeadLoad,
      horizontal_live_load: horizontalLiveLoad,
      service_class: serviceClass,
      panel_height: panelHeight
    };

    try {
      const response = await fetch("http://localhost:8000/calculate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.detail || "Error en el cálculo estructural del resolvedor.");
      }

      const data = await response.json();
      setCalcResult(data);
    } catch (err: any) {
      console.error(err);
      setCalcError(err.message || "No se pudo conectar con el servidor de cálculo local. Asegúrate de que run_server.py esté ejecutándose en http://localhost:8000.");
    } finally {
      setIsCalculating(false);
    }
  };

  const handleExecuteCalculationGlobal = async () => {
    setIsCalculating(true);
    setCalcError(null);

    // Determinar qué ID de pieza enviar (o 'none' si no hay selección)
    let pidToSend = selectedPieceId || "none";
    if (selectedPieceId) {
      const piece = framingPieces.find(p => p.id === selectedPieceId);
      const isVertical = piece && ['montante-largo', 'borde', 'jamba', 'montante-corto-sup', 'montante-corto-inf'].includes(piece.type);
      if (!isVertical) {
        pidToSend = "none";
      }
    }

    const payload = {
      width: activePanel.width,
      height: activePanel.height,
      max_spacing: activePanel.maxSpacing,
      invert_spacing: activePanel.invertSpacing,
      openings: activePanel.openings,
      sections: activePanel.sections,
      selected_piece_id: pidToSend,
      wind_zone: windZone,
      building_height: buildingHeight,
      terrain_category: terrainCategory,
      cp_coefficient: cpCoefficient,
      additional_dead_load: additionalDeadLoad,
      horizontal_live_load: horizontalLiveLoad,
      service_class: serviceClass,
      panel_height: panelHeight
    };

    try {
      const response = await fetch("http://localhost:8000/calculate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.detail || "Error en el cálculo estructural del resolvedor.");
      }

      const data = await response.json();
      setCalcResult(data);
    } catch (err: any) {
      console.error(err);
      setCalcError(err.message || "No se pudo conectar con el servidor de cálculo local. Asegúrate de que run_server.py esté ejecutándose en http://localhost:8000.");
    } finally {
      setIsCalculating(false);
    }
  };


  const renderSVGChart = (title: string, yVec: number[], valVec: number[], color: string, unit: string) => {
    if (!yVec || !valVec || yVec.length === 0) return null;

    const minVal = Math.min(...valVec);
    const maxVal = Math.max(...valVec);
    const absMax = Math.max(Math.abs(minVal), Math.abs(maxVal), 0.001);

    const chartW = 260;
    const chartH = 120;
    const pad = 20;

    const mapPt = (yVal: number, vVal: number) => {
      const L = yVec[yVec.length - 1] || 1;
      const svgY = chartH - pad - (yVal / L) * (chartH - 2 * pad);
      const svgX = chartW / 2 + (vVal / absMax) * (chartW / 2 - 2 * pad);
      return { x: svgX, y: svgY };
    };

    const pts: string[] = [];
    for (let i = 0; i < yVec.length; i++) {
      const pt = mapPt(yVec[i], valVec[i]);
      pts.push(`${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
    }

    const pathStr = `M ${pts.join(' L ')}`;

    const zeroStart = mapPt(0, 0);
    const zeroEnd = mapPt(yVec[yVec.length - 1], 0);

    return (
      <div style={{ marginTop: '0.8rem', background: 'rgba(0,0,0,0.25)', padding: '0.6rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
          <span>{title}</span>
          <strong style={{ color }}>{maxVal.toFixed(3)} {unit}</strong>
        </div>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <svg width={chartW} height={chartH} style={{ overflow: 'visible' }}>
            <line 
              x1={zeroStart.x} y1={zeroStart.y} 
              x2={zeroEnd.x} y2={zeroEnd.y} 
              stroke="rgba(255,255,255,0.15)" 
              strokeWidth={1.5} 
              strokeDasharray="2 2"
            />
            <path 
              d={pathStr} 
              fill="none" 
              stroke={color} 
              strokeWidth={2.5}
            />
            <text x={pad} y={chartH - 4} fill="var(--text-muted)" fontSize={8}>-{absMax.toFixed(2)}</text>
            <text x={chartW - pad - 25} y={chartH - 4} fill="var(--text-muted)" fontSize={8}>+{absMax.toFixed(2)}</text>
            <text x={chartW / 2 - 10} y={chartH - pad - 2} fill="var(--text-muted)" fontSize={8}>0</text>
          </svg>
        </div>
      </div>
    );
  };

  const interpolateDiagramValue = (yVec: number[], valVec: number[], targetY: number): number => {
    if (!yVec || !valVec || yVec.length === 0) return 0;
    if (targetY <= yVec[0]) return valVec[0];
    if (targetY >= yVec[yVec.length - 1]) return valVec[valVec.length - 1];
    for (let i = 0; i < yVec.length - 1; i++) {
      if (targetY >= yVec[i] && targetY <= yVec[i+1]) {
        const t = (targetY - yVec[i]) / (yVec[i+1] - yVec[i]);
        return valVec[i] + t * (valVec[i+1] - valVec[i]);
      }
    }
    return 0;
  };

  const renderHorizontalDiagram = (
    title: string, 
    yVec: number[], 
    valVec: number[], 
    color: string, 
    unit: string,
    isRuler = false,
    pieceName = ""
  ) => {
    if (!yVec || !valVec || yVec.length === 0) return null;

    const minVal = Math.min(...valVec);
    const maxVal = Math.max(...valVec);
    const absMax = Math.max(Math.abs(minVal), Math.abs(maxVal), 0.001);

    const svgW = 750;
    const svgH = isRuler ? 40 : 130;
    const padL = 60;
    const padR = 40;
    const padT = isRuler ? 5 : 15;
    const padB = isRuler ? 5 : 15;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;
    
    const L = yVec[yVec.length - 1] || 1.0;
    const yZero = padT + plotH / 2;

    const mapPt = (yVal: number, vVal: number) => {
      const x = padL + (yVal / L) * plotW;
      const y = padT + plotH / 2 - (vVal / absMax) * (plotH / 2 - 10);
      return { x, y };
    };

    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < yVec.length; i++) {
      pts.push(mapPt(yVec[i], valVec[i]));
    }

    let pathArea = "";
    if (pts.length > 0) {
      const startPt = mapPt(0, 0);
      const endPt = mapPt(L, 0);
      pathArea = `M ${startPt.x} ${startPt.y} ` + pts.map(p => `L ${p.x} ${p.y}`).join(' ') + ` L ${endPt.x} ${endPt.y} Z`;
    }

    const pathLine = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

    const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x_mouse = e.clientX - rect.left;
      const svgX = (x_mouse / rect.width) * svgW;
      if (svgX >= padL && svgX <= svgW - padR) {
        setDiagramCursorX(svgX);
      } else {
        setDiagramCursorX(null);
      }
    };

    const handleMouseLeave = () => {
      setDiagramCursorX(null);
    };

    let cursorVal = 0;
    let cursorPt = { x: 0, y: 0 };
    if (diagramCursorX !== null) {
      const targetY = ((diagramCursorX - padL) / plotW) * L;
      cursorVal = interpolateDiagramValue(yVec, valVec, targetY);
      cursorPt = mapPt(targetY, cursorVal);
    }

    const gridElements: any[] = [];
    const numDivs = 8;
    for (let i = 0; i <= numDivs; i++) {
      const yVal = (i / numDivs) * L;
      const vVal = interpolateDiagramValue(yVec, valVec, yVal);
      const ptZero = mapPt(yVal, 0);
      const ptVal = mapPt(yVal, vVal);
      
      const isExtreme = i === 0 || i === numDivs;
      
      gridElements.push(
        <g key={`grid-${i}`}>
          <line 
            x1={ptZero.x} 
            y1={isRuler ? padT + 10 : padT} 
            x2={ptZero.x} 
            y2={svgH - padB} 
            stroke={isExtreme ? "rgba(255, 255, 255, 0.4)" : "rgba(255, 255, 255, 0.12)"} 
            strokeWidth={isExtreme ? 1.5 : 1}
            strokeDasharray={isExtreme ? "none" : "2 2"} 
          />
          {!isRuler && (
            <>
              <line 
                x1={ptZero.x} 
                y1={ptZero.y} 
                x2={ptVal.x} 
                y2={ptVal.y} 
                stroke={color} 
                strokeWidth={1}
                strokeDasharray="2 1" 
              />
              <text 
                x={ptVal.x - 2} 
                y={ptVal.y + (vVal >= 0 ? -6 : 12)} 
                fill="var(--text-muted)" 
                fontSize={8.5} 
                fontWeight={500}
                style={{ userSelect: 'none' }}
                textAnchor={vVal >= 0 ? "end" : "start"}
                transform={`rotate(-90 ${ptVal.x} ${ptVal.y})`}
              >
                {vVal.toFixed(vVal === 0 ? 0 : 2)}
              </text>
            </>
          )}
        </g>
      );
    }

    if (isRuler) {
      return (
        <div style={{ background: '#0f172a', padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px 6px 0 0' }}>
          <svg 
            width="100%" 
            height={svgH} 
            viewBox={`0 0 ${svgW} ${svgH}`} 
            style={{ overflow: 'visible' }}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
          >
            <line x1={padL} y1={25} x2={svgW - padR} y2={25} stroke="#64748b" strokeWidth={1.5} />
            <text x={padL - 10} y={15} fill="#94a3b8" fontSize={9.5} fontWeight={700} textAnchor="end">Inicio (0.00)</text>
            <text x={svgW - padR + 10} y={15} fill="#94a3b8" fontSize={9.5} fontWeight={700} textAnchor="start">Fin ({L.toFixed(2)}m)</text>
            
            {gridElements}
            
            {(() => {
              const elements = [];
              const ticks = 4;
              for (let i = 0; i <= ticks; i++) {
                const yVal = (i / ticks) * L;
                const pt = mapPt(yVal, 0);
                elements.push(
                  <g key={`tick-${i}`}>
                    <line x1={pt.x} y1={20} x2={pt.x} y2={25} stroke="#64748b" strokeWidth={1.5} />
                    <text x={pt.x} y={15} fill="#64748b" fontSize={9} fontWeight={600} textAnchor="middle">{yVal.toFixed(2)} m</text>
                  </g>
                );
              }
              return elements;
            })()}

            <text x={padL + plotW / 2} y={38} fill="var(--primary)" fontSize={10} fontWeight={700} textAnchor="middle">» {pieceName} «</text>

            {diagramCursorX !== null && (
              <line x1={diagramCursorX} y1={5} x2={diagramCursorX} y2={svgH} stroke="#ef4444" strokeWidth={1.2} strokeDasharray="3 3" />
            )}
          </svg>
        </div>
      );
    }

    return (
      <div style={{ display: 'flex', flexDirection: 'column', background: '#0b0f19', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ 
          background: 'rgba(255,255,255,0.03)', 
          padding: '6px 12px', 
          fontSize: '0.78rem', 
          fontWeight: 700, 
          color: '#e2e8f0', 
          borderLeft: `4px solid ${color}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <span>{title}</span>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Mín: <strong style={{ color: '#fff' }}>{minVal.toFixed(2)}</strong> | Máx: <strong style={{ color: '#fff' }}>{maxVal.toFixed(2)}</strong> {unit}</span>
        </div>
        
        <div style={{ padding: '0.5rem 0' }}>
          <svg 
            width="100%" 
            height={svgH} 
            viewBox={`0 0 ${svgW} ${svgH}`} 
            style={{ overflow: 'visible' }}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
          >
            {gridElements}
            <line x1={padL} y1={yZero} x2={svgW - padR} y2={yZero} stroke="#64748b" strokeWidth={1.5} />
            <path d={pathArea} fill={color} fillOpacity={0.12} stroke="none" />
            <path d={pathLine} fill="none" stroke={color} strokeWidth={2} />
            {pts.length > 0 && (
              <>
                <circle cx={pts[0].x} cy={pts[0].y} r={3} fill={color} />
                <circle cx={pts[pts.length - 1].x} cy={pts[pts.length - 1].y} r={3} fill={color} />
              </>
            )}

            {diagramCursorX !== null && (
              <g>
                <line x1={diagramCursorX} y1={0} x2={diagramCursorX} y2={svgH} stroke="#ef4444" strokeWidth={1.2} strokeDasharray="3 3" />
                <circle cx={cursorPt.x} cy={cursorPt.y} r={4.5} fill="#ef4444" stroke="#fff" strokeWidth={1.5} />
                <g transform={`translate(${cursorPt.x + (cursorPt.x > svgW - 100 ? -90 : 10)}, ${Math.max(15, Math.min(svgH - 20, cursorPt.y - 10))})`}>
                  <rect width="80" height="20" rx="3" fill="rgba(239, 68, 68, 0.95)" stroke="#fff" strokeWidth={0.5} />
                  <text x="40" y="13" fill="#fff" fontSize={9.5} fontWeight={700} textAnchor="middle">
                    {cursorVal.toFixed(2)} {unit}
                  </text>
                </g>
              </g>
            )}
          </svg>
        </div>
      </div>
    );
  };

  const getPieceAxisLine3D = (piece: FramingPiece): { start: Point3D; end: Point3D } => {
    const secs = activePanel.sections;
    const w_durmiente = secs.durmiente.b / 1000.0;
    const w_testero = secs.testero.b / 1000.0;
    const w_jamba = secs.jamba.b / 1000.0;
    const w_dintel = secs.dintel.b / 1000.0;
    const w_alfeizar = secs.alfeizar.b / 1000.0;

    const dx = piece.w;
    const dy = piece.h;
    const x0 = piece.x;
    const x1 = piece.x + dx;
    const y0 = piece.y;
    const y1 = piece.y + dy;

    let ptStart: Point3D;
    let ptEnd: Point3D;

    const w_borde = secs.largo.b / 1000.0;

    if (piece.type === 'durmiente') {
      ptStart = { x: w_borde / 2, y: w_durmiente / 2, z: 0 };
      ptEnd = { x: activePanel.width - w_borde / 2, y: w_durmiente / 2, z: 0 };
    } else if (piece.type === 'testero') {
      ptStart = { x: w_borde / 2, y: activePanel.height - w_testero / 2, z: 0 };
      ptEnd = { x: activePanel.width - w_borde / 2, y: activePanel.height - w_testero / 2, z: 0 };
    } else if (piece.type === 'montante-largo' || piece.type === 'borde' || piece.type === 'jamba') {
      const x_c = (x0 + x1) / 2;
      ptStart = { x: x_c, y: w_durmiente / 2, z: 0 };
      ptEnd = { x: x_c, y: activePanel.height - w_testero / 2, z: 0 };
    } else if (piece.type === 'dintel') {
      const y_c = y0 + dy / 2;
      ptStart = { x: x0 - w_jamba / 2, y: y_c, z: 0 };
      ptEnd = { x: x1 + w_jamba / 2, y: y_c, z: 0 };
    } else if (piece.type === 'alfeizar') {
      const y_c = y0 + dy / 2;
      ptStart = { x: x0 - w_jamba / 2, y: y_c, z: 0 };
      ptEnd = { x: x1 + w_jamba / 2, y: y_c, z: 0 };
    } else if (piece.type === 'montante-corto-sup') {
      const x_c = (x0 + x1) / 2;
      ptStart = { x: x_c, y: y0 - w_dintel / 2, z: 0 };
      ptEnd = { x: x_c, y: activePanel.height - w_testero / 2, z: 0 };
    } else if (piece.type === 'montante-corto-inf') {
      const x_c = (x0 + x1) / 2;
      ptStart = { x: x_c, y: w_durmiente / 2, z: 0 };
      ptEnd = { x: x_c, y: y1 + w_alfeizar / 2, z: 0 };
    } else {
      if (dx > dy) {
        ptStart = { x: x0, y: (y0 + y1) / 2, z: 0 };
        ptEnd = { x: x1, y: (y0 + y1) / 2, z: 0 };
      } else {
        ptStart = { x: (x0 + x1) / 2, y: y0, z: 0 };
        ptEnd = { x: (x0 + x1) / 2, y: y1, z: 0 };
      }
    }
    return { start: ptStart, end: ptEnd };
  };

  const renderMiniVisor3D = (selId: string) => {
    const miniWidth = 220;
    const miniHeight = 150;
    const miniPadding = 15;
    const miniZoom = Math.min(
      (miniWidth - 2 * miniPadding) / activePanel.width,
      (miniHeight - 2 * miniPadding) / activePanel.height
    ) * 0.95;

    const projectMini3D = (pt: Point3D): Point2D => {
      const dx = pt.x - activePanel.width / 2;
      const dy = pt.y - activePanel.height / 2;
      const dz = pt.z;
      const x1 = dx * Math.cos(radY) + dz * Math.sin(radY);
      const z1 = -dx * Math.sin(radY) + dz * Math.cos(radY);
      const y2 = dy * Math.cos(rotX * Math.PI / 180) - z1 * Math.sin(rotX * Math.PI / 180);
      const u = miniWidth / 2 + x1 * miniZoom;
      const v = miniHeight / 2 - y2 * miniZoom;
      return { x: u, y: v };
    };

    return (
      <svg 
        width={miniWidth} 
        height={miniHeight} 
        style={{ background: 'rgba(0,0,0,0.4)', borderRadius: '6px', border: '1px solid var(--border-card)' }}
      >
        {/* Contorno del panel */}
        {(() => {
          const p00 = projectMini3D({ x: 0, y: 0, z: 0 });
          const p10 = projectMini3D({ x: activePanel.width, y: 0, z: 0 });
          const p11 = projectMini3D({ x: activePanel.width, y: activePanel.height, z: 0 });
          const p01 = projectMini3D({ x: 0, y: activePanel.height, z: 0 });
          return (
            <polygon
              points={`${p00.x},${p00.y} ${p10.x},${p10.y} ${p11.x},${p11.y} ${p01.x},${p01.y}`}
              fill="none"
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth={1}
              strokeDasharray="2 2"
            />
          );
        })()}
        {/* Huecos */}
        {activePanel.openings.map((op) => {
          const p00 = projectMini3D({ x: op.x, y: op.y, z: 0 });
          const p10 = projectMini3D({ x: op.x + op.w, y: op.y, z: 0 });
          const p11 = projectMini3D({ x: op.x + op.w, y: op.y + op.h, z: 0 });
          const p01 = projectMini3D({ x: op.x, y: op.y + op.h, z: 0 });
          return (
            <polygon
              key={`mini-op-${op.id}`}
              points={`${p00.x},${p00.y} ${p10.x},${p10.y} ${p11.x},${p11.y} ${p01.x},${p01.y}`}
              fill="rgba(21, 194, 236, 0.02)"
              stroke="rgba(21, 194, 236, 0.2)"
              strokeWidth={1}
            />
          );
        })}
        {/* Piezas en wireframe */}
        {framingPieces.map((p) => {
          const isSel = p.id === selId;
          const { start, end } = getPieceAxisLine3D(p);
          const pt1 = projectMini3D(start);
          const pt2 = projectMini3D(end);
          return (
            <line
              key={`mini-piece-${p.id}`}
              x1={pt1.x}
              y1={pt1.y}
              x2={pt2.x}
              y2={pt2.y}
              stroke={isSel ? '#df9c2c' : 'rgba(255,255,255,0.15)'}
              strokeWidth={isSel ? 3.5 : 1.2}
              strokeDasharray={p.type.startsWith('montante-corto') ? '3 2' : 'none'}
            />
          );
        })}
      </svg>
    );
  };

  // Validaciones geométricas de aberturas
  const validateOpenings = (width: number, height: number, ops: Opening[], secs: Sections) => {
    const b_jamba = secs.jamba.b / 1000.0;
    const b_durmiente = secs.durmiente.b / 1000.0;
    const b_testero = secs.testero.b / 1000.0;

    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      if (op.x < b_jamba) {
        return `El hueco ${i + 1} está demasiado cerca del borde izquierdo.`;
      }
      if (op.x + op.w > width - b_jamba) {
        return `El hueco ${i + 1} supera el borde derecho del panel.`;
      }
      if (op.y < b_durmiente && op.type === 'ventana') {
        return `La ventana ${i + 1} debe tener un antepecho (POS.Y > ${b_durmiente}m).`;
      }
      if (op.y + op.h > height - b_testero) {
        return `El hueco ${i + 1} supera el borde superior (Testero) del panel.`;
      }

      for (let j = i + 1; j < ops.length; j++) {
        const op2 = ops[j];
        const overlapX = (op.x < op2.x + op2.w) && (op.x + op.w > op2.x);
        const overlapY = (op.y < op2.y + op2.h) && (op.y + op.h > op2.y);
        
        if (overlapX && overlapY) {
          return `Los huecos ${i + 1} y ${j + 1} se están solapando.`;
        }
        
        if (overlapY && Math.abs(op.x + op.w - op2.x) < 2 * b_jamba && op.x < op2.x) {
          return `Los huecos ${i + 1} y ${j + 1} deben tener al menos un montante de separación.`;
        }
      }
    }
    return null;
  };

  // Algoritmo del Motor Geométrico 2D
  const generateFramingLayout = (panel: PanelState) => {
    const pieces: FramingPiece[] = [];
    const secs = panel.sections;

    const w_durmiente = secs.durmiente.b / 1000.0;
    const w_testero = secs.testero.b / 1000.0;
    const w_jamba = secs.jamba.b / 1000.0;
    const w_dintel = secs.dintel.b / 1000.0;
    const w_alfeizar = secs.alfeizar.b / 1000.0;
    const w_largo = secs.largo.b / 1000.0;
    const w_corto = secs.corto.b / 1000.0;
    const w_borde = w_largo;

    // 1. DURMIENTE
    pieces.push({
      id: 'durmiente',
      type: 'durmiente',
      name: 'Durmiente',
      x: 0,
      y: 0,
      w: panel.width,
      h: w_durmiente,
      length: panel.width,
      sec_b: secs.durmiente.b,
      sec_h: secs.durmiente.h
    });

    // 2. TESTERO
    pieces.push({
      id: 'testero',
      type: 'testero',
      name: 'Testero',
      x: 0,
      y: panel.height - w_testero,
      w: panel.width,
      h: w_testero,
      length: panel.width,
      sec_b: secs.testero.b,
      sec_h: secs.testero.h
    });

    // 3. MONTANTES DE BORDE
    pieces.push({
      id: 'borde-izq',
      type: 'borde',
      name: 'Montante de Borde (Izq)',
      x: 0,
      y: w_durmiente,
      w: w_borde,
      h: panel.height - w_durmiente - w_testero,
      length: panel.height - w_durmiente - w_testero,
      sec_b: secs.largo.b,
      sec_h: secs.largo.h
    });
    pieces.push({
      id: 'borde-der',
      type: 'borde',
      name: 'Montante de Borde (Der)',
      x: panel.width - w_borde,
      y: w_durmiente,
      w: w_borde,
      h: panel.height - w_durmiente - w_testero,
      length: panel.height - w_durmiente - w_testero,
      sec_b: secs.largo.b,
      sec_h: secs.largo.h
    });

    // 4. MONTANTES DE HUECO
    panel.openings.forEach((op, idx) => {
      pieces.push({
        id: `jamba-izq-${op.id}`,
        type: 'jamba',
        name: `Montante de Hueco Izq. (Hueco ${idx + 1})`,
        x: op.x - w_jamba,
        y: w_durmiente,
        w: w_jamba,
        h: panel.height - w_durmiente - w_testero,
        length: panel.height - w_durmiente - w_testero,
        sec_b: secs.jamba.b,
        sec_h: secs.jamba.h
      });

      pieces.push({
        id: `jamba-der-${op.id}`,
        type: 'jamba',
        name: `Montante de Hueco Der. (Hueco ${idx + 1})`,
        x: op.x + op.w,
        y: w_durmiente,
        w: w_jamba,
        h: panel.height - w_durmiente - w_testero,
        length: panel.height - w_durmiente - w_testero,
        sec_b: secs.jamba.b,
        sec_h: secs.jamba.h
      });

      // 5. DINTELES
      pieces.push({
        id: `dintel-${op.id}`,
        type: 'dintel',
        name: `Dintel (Hueco ${idx + 1})`,
        x: op.x,
        y: op.y + op.h,
        w: op.w,
        h: w_dintel,
        length: op.w,
        sec_b: secs.dintel.b,
        sec_h: secs.dintel.h
      });

      // 6. ALFEIZARES (Solo para ventanas, Y > 0)
      if (op.type === 'ventana' && op.y > 0) {
        pieces.push({
          id: `alfeizar-${op.id}`,
          type: 'alfeizar',
          name: `Alfeizar (Hueco ${idx + 1})`,
          x: op.x,
          y: op.y - w_alfeizar,
          w: op.w,
          h: w_alfeizar,
          length: op.w,
          sec_b: secs.alfeizar.b,
          sec_h: secs.alfeizar.h
        });
      }
    });

    // 7. MONTANTES LARGOS MODULARES
    const numStuds = Math.floor((panel.width - w_borde) / panel.maxSpacing);

    for (let k = 1; k <= numStuds; k++) {
      let x_mod = 0;
      if (panel.invertSpacing) {
        x_mod = panel.width - w_borde - k * panel.maxSpacing - w_largo;
      } else {
        x_mod = k * panel.maxSpacing;
      }

      let overlapsJamb = false;
      
      // Distancia mínima de 150mm a los montantes de borde (extremos)
      if (x_mod < w_borde + 0.15 || x_mod > panel.width - w_borde - w_largo - 0.15) {
        overlapsJamb = true;
      }
      
      // Distancia mínima de 150mm a los montantes de hueco (jambas)
      if (!overlapsJamb) {
        for (const op of panel.openings) {
          const jambaIzqX = op.x - w_jamba;
          const jambaDerX = op.x + op.w;
          if (Math.abs(x_mod - jambaIzqX) < 0.15 || Math.abs(x_mod - jambaDerX) < 0.15) {
            overlapsJamb = true;
            break;
          }
        }
      }

      if (overlapsJamb) {
        continue;
      }

      let insideOpeningRange = false;
      for (const op of panel.openings) {
        if (x_mod + w_largo > op.x - 0.005 && x_mod < op.x + op.w + 0.005) {
          insideOpeningRange = true;
          break;
        }
      }

      if (!insideOpeningRange) {
        pieces.push({
          id: `montante-largo-${k}`,
          type: 'montante-largo',
          name: `Montante Largo (X=${x_mod.toFixed(2)}m)`,
          x: x_mod,
          y: w_durmiente,
          w: w_largo,
          h: panel.height - w_durmiente - w_testero,
          length: panel.height - w_durmiente - w_testero,
          sec_b: secs.largo.b,
          sec_h: secs.largo.h
        });
      }
    }

    // 8. MONTANTES CORTOS (A partir de los montantes de hueco)
    panel.openings.forEach((op, idx) => {
      const numShorts = Math.floor(op.w / panel.maxSpacing);

      for (let k = 1; k <= numShorts; k++) {
        let x_corto = 0;
        if (panel.invertSpacing) {
          x_corto = op.x + op.w - k * panel.maxSpacing - w_corto;
        } else {
          x_corto = op.x + k * panel.maxSpacing;
        }

        if (x_corto < op.x + 0.01 || x_corto > op.x + op.w - w_corto - 0.01) {
          continue;
        }

        const y_sup = op.y + op.h + w_dintel;
        const h_sup = panel.height - w_testero - y_sup;
        
        // Comprobar si está demasiado cerca de los montantes de hueco (jambas)
        const distToLeftJamb = Math.abs(x_corto - op.x);
        const distToRightJamb = Math.abs(x_corto - (op.x + op.w - w_corto));
        const isTooCloseToJambs = distToLeftJamb < 0.15 || distToRightJamb < 0.15;

        if (h_sup > 0.01 && !isTooCloseToJambs) {
          pieces.push({
            id: `montante-corto-sup-${op.id}-${k}`,
            type: 'montante-corto-sup',
            name: `Montante Corto Sup. (Hueco ${idx + 1}, X=${x_corto.toFixed(2)}m)`,
            x: x_corto,
            y: y_sup,
            w: w_corto,
            h: h_sup,
            length: h_sup,
            sec_b: secs.corto.b,
            sec_h: secs.corto.h
          });
        }

        if (op.type === 'ventana' && op.y > 0) {
          const y_inf = w_durmiente;
          const h_inf = op.y - w_alfeizar - y_inf;
          if (h_inf > 0.01 && !isTooCloseToJambs) {
            pieces.push({
              id: `montante-corto-inf-${op.id}-${k}`,
              type: 'montante-corto-inf',
              name: `Montante Corto Inf. (Hueco ${idx + 1}, X=${x_corto.toFixed(2)}m)`,
              x: x_corto,
              y: y_inf,
              w: w_corto,
              h: h_inf,
              length: h_inf,
              sec_b: secs.corto.b,
              sec_h: secs.corto.h
            });
          }
        }
      }
    });

    setFramingPieces(pieces);
  };

  // Manejo de aberturas modulares (Borradores)
  const addOpening = (type: 'ventana' | 'puerta') => {
    const id = Date.now().toString();
    const newOpening: Opening = {
      id,
      type,
      x: draftWidth / 2 - 0.5,
      y: type === 'ventana' ? 1.0 : 0.0,
      w: 1.0,
      h: type === 'ventana' ? 1.2 : 2.1
    };
    setDraftOpenings([...draftOpenings, newOpening]);
  };

  const removeOpening = (id: string) => {
    setDraftOpenings(draftOpenings.filter(op => op.id !== id));
  };

  const updateOpening = (id: string, field: keyof Opening, value: number) => {
    setDraftOpenings(draftOpenings.map(op => {
      if (op.id === id) {
        if (op.type === 'puerta' && field === 'y') {
          return { ...op, y: 0 };
        }
        return { ...op, [field]: value };
      }
      return op;
    }));
  };

  // Manejo de secciones (Borradores)
  const updateSection = (elementKey: keyof Sections, field: keyof SectionConfig, val: any) => {
    setDraftSections({
      ...draftSections,
      [elementKey]: {
        ...draftSections[elementKey],
        [field]: val
      }
    });
  };

  // Rotación interactiva por arrastre (3D Orbit)
  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (e.button === 2) return; // ignore right clicks
    setIsDragging(true);
    setDragStart({
      x: e.clientX,
      y: e.clientY,
      rotX: rotX,
      rotY: rotY,
      panX: panOffset.x,
      panY: panOffset.y
    });
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!isDragging) return;
    const deltaX = e.clientX - dragStart.x;
    const deltaY = e.clientY - dragStart.y;
    
    if (e.shiftKey) {
      setPanOffset({
        x: dragStart.panX + deltaX,
        y: dragStart.panY + deltaY
      });
    } else {
      const sensitivity = 0.4;
      let newRotY = dragStart.rotY + deltaX * sensitivity;
      let newRotX = dragStart.rotX - deltaY * sensitivity;
      
      newRotY = Math.max(-80, Math.min(80, newRotY));
      newRotX = Math.max(-45, Math.min(45, newRotX));
      
      setRotY(newRotY);
      setRotX(newRotX);
    }
  };

  const handleMouseUpOrLeave = () => {
    setIsDragging(false);
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const zoomFactor = 1.1;
    if (e.deltaY < 0) {
      setUserZoom(prev => Math.min(5, prev * zoomFactor));
    } else {
      setUserZoom(prev => Math.max(0.2, prev / zoomFactor));
    }
  };

  const handleTouchStart = (e: React.TouchEvent<SVGSVGElement>) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      setDragStart({
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        rotX: rotX,
        rotY: rotY,
        panX: panOffset.x,
        panY: panOffset.y
      });
    }
  };

  const handleTouchMove = (e: React.TouchEvent<SVGSVGElement>) => {
    if (!isDragging || e.touches.length !== 1) return;
    const deltaX = e.touches[0].clientX - dragStart.x;
    const deltaY = e.touches[0].clientY - dragStart.y;
    
    const sensitivity = 0.4;
    let newRotY = dragStart.rotY + deltaX * sensitivity;
    let newRotX = dragStart.rotX - deltaY * sensitivity;
    
    newRotY = Math.max(-80, Math.min(80, newRotY));
    newRotX = Math.max(-45, Math.min(45, newRotX));
    
    setRotY(newRotY);
    setRotX(newRotX);
  };

  const handlePieceContextMenu = (e: React.MouseEvent, pieceId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      show: true,
      x: e.clientX,
      y: e.clientY,
      pieceId
    });
  };

  // Colores HSL base para piezas
  const getPieceBaseColor = (type: FramingPiece['type'], isSelected: boolean) => {
    if (isSelected) return 'var(--primary)';
    
    switch (type) {
      case 'durmiente':
      case 'testero':
        return '#df9c2c'; // Ocre madera
      case 'borde':
        return '#64748b'; // Gris
      case 'jamba':
        return '#10b981'; // Verde (Montante de hueco)
      case 'dintel':
      case 'alfeizar':
        return '#f97316'; // Coral
      case 'montante-largo':
        return '#15c2ec'; // Cyan
      case 'montante-corto-sup':
      case 'montante-corto-inf':
        return '#a855f7'; // Púrpura
      default:
        return '#ffffff';
    }
  };

  // Parámetros de Cámara 3D Fijos
  const depthScale = 1.2;

  // Convertir color hexadecimal a HSL para aplicar sombreado
  const hexToHSL = (hex: string): { h: number; s: number; l: number } => {
    if (hex === '#df9c2c') return { h: 37, s: 74, l: 52 };
    if (hex === '#64748b') return { h: 215, s: 16, l: 47 };
    if (hex === '#10b981') return { h: 161, s: 84, l: 39 };
    if (hex === '#f97316') return { h: 24, s: 96, l: 53 };
    if (hex === '#15c2ec') return { h: 191, s: 84, l: 50 };
    if (hex === '#a855f7') return { h: 270, s: 91, l: 65 };
    if (hex === 'var(--primary)') return { h: 35, s: 80, l: 55 };
    return { h: 0, s: 0, l: 100 };
  };

  const getShadedColor = (hexColor: string, shadingMultiplier: number) => {
    const { h, s, l } = hexToHSL(hexColor);
    const newL = Math.max(5, Math.min(95, l * shadingMultiplier));
    return `hsl(${h}, ${s}%, ${newL}%)`;
  };

  // ----------------------------------------------------
  // MATEMÁTICAS DEL MOTOR DE PROYECCIÓN 3D (ISOMÉTRICO)
  // ----------------------------------------------------
  
  const radX = (rotX * Math.PI) / 180;
  const radY = (rotY * Math.PI) / 180;

  const zoom = Math.min(
    (svgWidth - 2 * padding) / activePanel.width,
    (svgHeight - 2 * padding) / activePanel.height
  ) * 0.95;

  const project3D = (pt: Point3D): Point2D => {
    const dx = pt.x - activePanel.width / 2;
    const dy = pt.y - activePanel.height / 2;
    const dz = pt.z;

    const x1 = dx * Math.cos(radY) + dz * Math.sin(radY);
    const z1 = -dx * Math.sin(radY) + dz * Math.cos(radY);

    const y2 = dy * Math.cos(rotX * Math.PI / 180) - z1 * Math.sin(rotX * Math.PI / 180);

    const zoomVal = zoom * userZoom;
    const u = svgWidth / 2 + x1 * zoomVal + panOffset.x;
    const v = svgHeight / 2 - y2 * zoomVal + panOffset.y;

    return { x: u, y: v };
  };

  const getRotatedZ = (x: number, y: number, z: number): number => {
    const dx = x - activePanel.width / 2;
    const dy = y - activePanel.height / 2;
    const dz = z;

    const z1 = -dx * Math.sin(radY) + dz * Math.cos(radY);
    const z2 = dy * Math.sin(radX) + z1 * Math.cos(radX);
    return z2;
  };

  const getPieceFaces = (piece: FramingPiece): Face3D[] => {
    const secs = activePanel.sections;
    const dx = piece.w;
    const dy = piece.h;
    
    let sectionDepthMm = 145.0;
    if (piece.type === 'durmiente') sectionDepthMm = secs.durmiente.h;
    else if (piece.type === 'testero') sectionDepthMm = secs.testero.h;
    else if (piece.type === 'jamba') sectionDepthMm = secs.jamba.h;
    else if (piece.type === 'dintel') sectionDepthMm = secs.dintel.h;
    else if (piece.type === 'alfeizar') sectionDepthMm = secs.alfeizar.h;
    else if (piece.type === 'montante-largo' || piece.type === 'borde') sectionDepthMm = secs.largo.h;
    else if (piece.type === 'montante-corto-sup' || piece.type === 'montante-corto-inf') sectionDepthMm = secs.corto.h;

    const dz = (sectionDepthMm / 1000.0) * depthScale;

    const x0 = piece.x;
    const x1 = piece.x + dx;
    const y0 = piece.y;
    const y1 = piece.y + dy;
    const z0 = -dz / 2;
    const z1 = dz / 2;

    const v000 = { x: x0, y: y0, z: z0 };
    const v100 = { x: x1, y: y0, z: z0 };
    const v010 = { x: x0, y: y1, z: z0 };
    const v110 = { x: x1, y: y1, z: z0 };
    const v001 = { x: x0, y: y0, z: z1 };
    const v101 = { x: x1, y: y0, z: z1 };
    const v011 = { x: x0, y: y1, z: z1 };
    const v111 = { x: x1, y: y1, z: z1 };

    const p000 = project3D(v000);
    const p100 = project3D(v100);
    const p010 = project3D(v010);
    const p110 = project3D(v110);
    const p001 = project3D(v001);
    const p101 = project3D(v101);
    const p011 = project3D(v011);
    const p111 = project3D(v111);

    const faces: Face3D[] = [
      {
        type: 'front',
        vertices: [p001, p101, p111, p011],
        z_rot: getRotatedZ((x0 + x1) / 2, (y0 + y1) / 2, z1),
        shading: 1.0
      },
      {
        type: 'back',
        vertices: [p000, p100, p110, p010],
        z_rot: getRotatedZ((x0 + x1) / 2, (y0 + y1) / 2, z0),
        shading: 0.65
      },
      {
        type: 'left',
        vertices: [p000, p001, p011, p010],
        z_rot: getRotatedZ(x0, (y0 + y1) / 2, (z0 + z1) / 2),
        shading: 0.82
      },
      {
        type: 'right',
        vertices: [p100, p101, p111, p110],
        z_rot: getRotatedZ(x1, (y0 + y1) / 2, (z0 + z1) / 2),
        shading: 0.88
      },
      {
        type: 'top',
        vertices: [p010, p110, p111, p011],
        z_rot: getRotatedZ((x0 + x1) / 2, y1, (z0 + z1) / 2),
        shading: 1.15
      },
      {
        type: 'bottom',
        vertices: [p000, p100, p101, p001],
        z_rot: getRotatedZ((x0 + x1) / 2, y0, (z0 + z1) / 2),
        shading: 0.72
      }
    ];

    return faces;
  };

  interface RenderableFace {
    piece: FramingPiece;
    face: Face3D;
  }

  const getPiecePriority = (type: FramingPiece['type']): number => {
    switch (type) {
      case 'montante-corto-sup':
      case 'montante-corto-inf':
        return 1;
      case 'dintel':
      case 'alfeizar':
        return 2;
      case 'montante-largo':
      case 'borde':
        return 3;
      case 'jamba':
        return 4;
      case 'testero':
      case 'durmiente':
        return 5;
      default:
        return 0;
    }
  };

  const getSorted3DLayout = (): RenderableFace[] => {
    const allFaces: RenderableFace[] = [];

    framingPieces.forEach((piece) => {
      const faces = getPieceFaces(piece);
      faces.forEach((face) => {
        allFaces.push({ piece, face });
      });
    });

    allFaces.sort((a, b) => {
      // 1. Clasificar por grupo de cara (back < sides < front)
      const getFaceGroupValue = (type: Face3D['type']): number => {
        if (type === 'back') return 1;
        if (type === 'front') return 3;
        return 2; // left, right, top, bottom
      };

      const groupA = getFaceGroupValue(a.face.type);
      const groupB = getFaceGroupValue(b.face.type);

      if (groupA !== groupB) {
        return groupA - groupB;
      }

      // 2. Si están en el mismo grupo:
      if (groupA === 1 || groupA === 3) {
        // Caras coplanares traseras o frontales: ordenar estrictamente por prioridad constructiva
        const pA = getPiecePriority(a.piece.type);
        const pB = getPiecePriority(b.piece.type);
        if (pA !== pB) {
          return pA - pB;
        }
      }

      // Para caras laterales, o desempates de la misma prioridad: usar profundidad z_rot
      return a.face.z_rot - b.face.z_rot;
    });

    return allFaces;
  };


  const getPieceAxisLine = (piece: FramingPiece): { start: Point2D; end: Point2D } => {
    const secs = activePanel.sections;
    const w_durmiente = secs.durmiente.b / 1000.0;
    const w_testero = secs.testero.b / 1000.0;
    const w_jamba = secs.jamba.b / 1000.0;
    const w_dintel = secs.dintel.b / 1000.0;
    const w_alfeizar = secs.alfeizar.b / 1000.0;

    const dx = piece.w;
    const dy = piece.h;

    const x0 = piece.x;
    const x1 = piece.x + dx;
    const y0 = piece.y;
    const y1 = piece.y + dy;

    let ptStart: Point3D;
    let ptEnd: Point3D;

    const w_borde = secs.largo.b / 1000.0;

    if (piece.type === 'durmiente') {
      ptStart = { x: w_borde / 2, y: w_durmiente / 2, z: 0 };
      ptEnd = { x: activePanel.width - w_borde / 2, y: w_durmiente / 2, z: 0 };
    } else if (piece.type === 'testero') {
      ptStart = { x: w_borde / 2, y: activePanel.height - w_testero / 2, z: 0 };
      ptEnd = { x: activePanel.width - w_borde / 2, y: activePanel.height - w_testero / 2, z: 0 };
    } else if (piece.type === 'montante-largo' || piece.type === 'borde' || piece.type === 'jamba') {
      // Extender del eje del durmiente al eje del testero
      const x_c = (x0 + x1) / 2;
      ptStart = { x: x_c, y: w_durmiente / 2, z: 0 };
      ptEnd = { x: x_c, y: activePanel.height - w_testero / 2, z: 0 };
    } else if (piece.type === 'dintel') {
      // Extender hasta los ejes de las jambas
      const y_c = y0 + dy / 2;
      ptStart = { x: x0 - w_jamba / 2, y: y_c, z: 0 };
      ptEnd = { x: x1 + w_jamba / 2, y: y_c, z: 0 };
    } else if (piece.type === 'alfeizar') {
      // Extender hasta los ejes de las jambas
      const y_c = y0 + dy / 2;
      ptStart = { x: x0 - w_jamba / 2, y: y_c, z: 0 };
      ptEnd = { x: x1 + w_jamba / 2, y: y_c, z: 0 };
    } else if (piece.type === 'montante-corto-sup') {
      // Extender desde el eje del dintel hasta el eje del testero
      const x_c = (x0 + x1) / 2;
      ptStart = { x: x_c, y: y0 - w_dintel / 2, z: 0 };
      ptEnd = { x: x_c, y: activePanel.height - w_testero / 2, z: 0 };
    } else if (piece.type === 'montante-corto-inf') {
      // Extender desde el eje del durmiente hasta el eje del alfeizar
      const x_c = (x0 + x1) / 2;
      ptStart = { x: x_c, y: w_durmiente / 2, z: 0 };
      ptEnd = { x: x_c, y: y1 + w_alfeizar / 2, z: 0 };
    } else {
      // Fallback general
      if (dx > dy) {
        ptStart = { x: x0, y: (y0 + y1) / 2, z: 0 };
        ptEnd = { x: x1, y: (y0 + y1) / 2, z: 0 };
      } else {
        ptStart = { x: (x0 + x1) / 2, y: y0, z: 0 };
        ptEnd = { x: (x0 + x1) / 2, y: y1, z: 0 };
      }
    }

    return {
      start: project3D(ptStart),
      end: project3D(ptEnd)
    };
  };

  // Ajustes de Visualización
  const [showGridGuides, setShowGridGuides] = useState<boolean>(true);



  const renderableFaces = getSorted3DLayout();

  const getOpeningOutlinePoints = (op: Opening): string => {
    const p00 = project3D({ x: op.x, y: op.y, z: 0 });
    const p10 = project3D({ x: op.x + op.w, y: op.y, z: 0 });
    const p11 = project3D({ x: op.x + op.w, y: op.y + op.h, z: 0 });
    const p01 = project3D({ x: op.x, y: op.y + op.h, z: 0 });

    return `${p00.x},${p00.y} ${p10.x},${p10.y} ${p11.x},${p11.y} ${p01.x},${p01.y}`;
  };
  const renderArrow3D = (xStart: number, yStart: number, zStart: number, xEnd: number, yEnd: number, zEnd: number, color: string, strokeWidth = 1.5) => {
    const pt1 = project3D({ x: xStart, y: yStart, z: zStart });
    const pt2 = project3D({ x: xEnd, y: yEnd, z: zEnd });
    
    const dx = pt2.x - pt1.x;
    const dy = pt2.y - pt1.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    
    if (len < 1e-4) return null;
    
    const ux = dx / len;
    const uy = dy / len;
    const px = -uy;
    const py = ux;
    
    const arrowHeadLen = 6;
    const arrowHeadWidth = 3.5;
    
    const h1x = pt2.x - ux * arrowHeadLen + px * arrowHeadWidth;
    const h1y = pt2.y - uy * arrowHeadLen + py * arrowHeadWidth;
    const h2x = pt2.x - ux * arrowHeadLen - px * arrowHeadWidth;
    const h2y = pt2.y - uy * arrowHeadLen - py * arrowHeadWidth;
    
    const id = `arrow-${xStart.toFixed(2)}-${yStart.toFixed(2)}-${zStart.toFixed(2)}-${color}-${Math.random()}`;
    
    return (
      <g key={id}>
        <line x1={pt1.x} y1={pt1.y} x2={pt2.x} y2={pt2.y} stroke={color} strokeWidth={strokeWidth} />
        <line x1={pt2.x} y1={pt2.y} x2={h1x} y2={h1y} stroke={color} strokeWidth={strokeWidth} />
        <line x1={pt2.x} y1={pt2.y} x2={h2x} y2={h2y} stroke={color} strokeWidth={strokeWidth} />
      </g>
    );
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'radial-gradient(circle at 50% 0%, #17223b 0%, #0b0f19 70%)', overflow: 'hidden', width: '100vw' }}>
      
      {/* SIDEBAR DE NAVEGACIÓN IZQUIERDO */}
      <nav 
        className={`nav-sidebar ${sidebarExpanded ? 'expanded' : ''}`}
        onMouseEnter={() => setSidebarExpanded(true)}
        onMouseLeave={() => setSidebarExpanded(false)}
        style={{
          width: sidebarExpanded ? '240px' : '70px',
          background: 'var(--bg-card)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          color: 'var(--text-primary)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          padding: '2.5rem 0.75rem 1.5rem 0.75rem',
          boxShadow: 'none',
          transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          zIndex: 100,
          borderRight: '1px solid var(--border-card)',
          flexShrink: 0,
          position: 'relative'
        }}
      >
        {/* MENÚ DE NAVEGACIÓN */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1 }}>
          {[
            { id: 'geometria', label: 'Geometría', icon: <FolderTree size={20} /> },
            { id: 'secciones', label: 'Secciones', icon: <Layers size={20} /> },
            { id: 'cargas', label: 'Cargas', icon: <Activity size={20} /> },
            { id: 'resultados', label: 'Resultados', icon: <TrendingUp size={20} /> },
            { id: 'ajustes', label: 'Ajustes', icon: <Settings size={20} /> }
          ].map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id as any)}
                className={`nav-sidebar-item ${isActive ? 'active' : ''}`}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '24px', flexShrink: 0 }}>
                  {item.icon}
                </div>
                <span style={{ fontSize: '0.9rem', opacity: sidebarExpanded ? 1 : 0, transition: 'opacity 0.2s ease' }}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* CONTENIDO PRINCIPAL DE LA APLICACIÓN */}
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '1.5rem', gap: '1.5rem', overflowY: 'auto', maxHeight: '100vh', boxSizing: 'border-box' }}>
        
        {/* HEADER */}
        <header className="app-header" style={{ margin: 0 }}>
          <div className="brand-section">
            <Layers className="brand-logo" size={32} />
            <div>
              <h1 className="brand-title">Modelador 3D Entramados de Madera</h1>
              <p className="brand-subtitle">Modulado de Estructuras 3D • CTE DB-SE-M / Eurocódigo 5</p>
            </div>
          </div>
          
          <div className="status-badge">
            <div className="status-dot connected"></div>
            <span>Visualizador 3D Activo</span>
          </div>
        </header>

        {/* GRILLA DE LA APLICACIÓN */}
        <div className="dashboard-grid" style={{ display: 'grid', gridTemplateColumns: '330px 1fr', gap: '1.5rem', flex: 1, alignItems: 'stretch' }}>
          
          {/* PANEL DE PROPIEDADES LATERAL */}
          <aside className="glass-card" style={{ maxHeight: 'calc(100vh - 180px)', overflowY: 'auto' }}>
            <div className="input-form-section">
                
                {/* VISTA FORMULARIO: GEOMETRÍA */}
                {activeTab === 'geometria' && (
                  <>
                    {/* TABS DE GEOMETRÍA (PANEL, HUECOS) */}
                    <div className="tab-header" style={{ marginBottom: '1rem', display: 'flex', gap: '0.25rem' }}>
                      <button 
                        type="button"
                        onClick={() => setActiveFormTab('dimensions')}
                        className={`tab-btn ${activeFormTab === 'dimensions' ? 'active' : ''}`}
                        style={{ flex: 1, padding: '0.3rem 0.5rem', fontSize: '0.8rem' }}
                      >
                        Panel
                      </button>
                      <button 
                        type="button"
                        onClick={() => setActiveFormTab('openings')}
                        className={`tab-btn ${activeFormTab === 'openings' ? 'active' : ''}`}
                        style={{ flex: 1, padding: '0.3rem 0.5rem', fontSize: '0.8rem' }}
                      >
                        Huecos ({draftOpenings.length})
                      </button>
                    </div>

                    {/* CONTENIDO SUB-TAB: DIMENSIONES */}
                    {activeFormTab === 'dimensions' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <h3 className="form-group-title" style={{ fontSize: '0.95rem' }}>
                          <Calculator size={16} />
                          Dimensiones de Panel
                        </h3>
                        
                        <div className="form-row">
                          <div className="input-container">
                            <label htmlFor="panelWidth">Ancho panel (W) [m]</label>
                            <input 
                              id="panelWidth"
                              type="number" 
                              step="0.1"
                              min="1"
                              max="15"
                              value={draftWidth} 
                              onChange={(e) => setDraftWidth(parseFloat(e.target.value) || 1)}
                              className="input-field" 
                            />
                          </div>
                          <div className="input-container">
                            <label htmlFor="panelHeight">Alto panel (H) [m]</label>
                            <input 
                              id="panelHeight"
                              type="number" 
                              step="0.1"
                              min="1"
                              max="5"
                              value={draftHeight} 
                              onChange={(e) => setDraftHeight(parseFloat(e.target.value) || 1)}
                              className="input-field" 
                            />
                          </div>
                        </div>

                        <div className="input-container">
                          <label htmlFor="maxSpacing">Separación modulado (d) [m]</label>
                          <input 
                            id="maxSpacing"
                            type="number" 
                            step="0.025"
                            min="0.2"
                            max="0.625"
                            value={draftMaxSpacing} 
                            onChange={(e) => setDraftMaxSpacing(Math.min(0.625, parseFloat(e.target.value) || 0.2))}
                            className="input-field" 
                          />
                        </div>

                        <label className="checkbox-container" style={{ marginTop: '0.25rem' }}>
                          <input 
                            type="checkbox" 
                            checked={draftInvertSpacing} 
                            onChange={(e) => setDraftInvertSpacing(e.target.checked)} 
                          />
                          <span>Invertir modulado (Dcha a Izda)</span>
                        </label>
                      </div>
                    )}

                    {/* CONTENIDO SUB-TAB: HUECOS */}
                    {activeFormTab === 'openings' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <h3 className="form-group-title" style={{ fontSize: '0.95rem' }}>
                          <Layers size={16} />
                          Aberturas en Panel
                        </h3>

                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button 
                            type="button" 
                            onClick={() => addOpening('ventana')}
                            className="btn-calculate"
                            style={{ margin: 0, padding: '0.5rem', fontSize: '0.85rem' }}
                          >
                            <Plus size={14} />
                            + Ventana
                          </button>
                          <button 
                            type="button" 
                            onClick={() => addOpening('puerta')}
                            className="btn-calculate"
                            style={{ margin: 0, padding: '0.5rem', fontSize: '0.85rem', background: 'linear-gradient(135deg, #15c2ec 0%, #0891b2 100%)' }}
                          >
                            <Plus size={14} />
                            + Puerta
                          </button>
                        </div>

                        {draftOpenings.length === 0 ? (
                          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center', margin: '1rem 0' }}>
                            No hay aberturas añadidas.
                          </p>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '280px', overflowY: 'auto', paddingRight: '4px' }}>
                            {draftOpenings.map((op, idx) => (
                              <div 
                                key={op.id} 
                                style={{ 
                                  padding: '0.75rem', 
                                  borderRadius: '8px', 
                                  background: 'rgba(255,255,255,0.02)', 
                                  border: '1px solid var(--border-card)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.5rem'
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary)', textTransform: 'capitalize' }}>
                                    #{idx + 1} • {op.type}
                                  </span>
                                  <button 
                                    type="button" 
                                    onClick={() => removeOpening(op.id)}
                                    style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: '2px' }}
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </div>

                                <div className="form-row">
                                  <div className="input-container">
                                    <label>POS. X (m)</label>
                                    <input 
                                      type="number" 
                                      step="0.05"
                                      min="0"
                                      value={op.x} 
                                      onChange={(e) => updateOpening(op.id, 'x', parseFloat(e.target.value) || 0)}
                                      className="input-field" 
                                    />
                                  </div>
                                  {op.type === 'ventana' ? (
                                    <div className="input-container">
                                      <label>POS. Y (m)</label>
                                      <input 
                                        type="number" 
                                        step="0.05"
                                        min="0"
                                        value={op.y} 
                                        onChange={(e) => updateOpening(op.id, 'y', parseFloat(e.target.value) || 0)}
                                        className="input-field" 
                                      />
                                    </div>
                                  ) : (
                                    <div className="input-container">
                                      <label>POS. Y (m)</label>
                                      <input 
                                        type="text" 
                                        disabled 
                                        value="0.00" 
                                        className="input-field"
                                        style={{ opacity: 0.5 }}
                                      />
                                    </div>
                                  )}
                                </div>

                                <div className="form-row">
                                  <div className="input-container">
                                    <label>Ancho w (m)</label>
                                    <input 
                                      type="number" 
                                      step="0.05"
                                      min="0.2"
                                      value={op.w} 
                                      onChange={(e) => updateOpening(op.id, 'w', parseFloat(e.target.value) || 0.2)}
                                      className="input-field" 
                                    />
                                  </div>
                                  <div className="input-container">
                                    <label>Alto h (m)</label>
                                    <input 
                                      type="number" 
                                      step="0.05"
                                      min="0.2"
                                      value={op.h} 
                                      onChange={(e) => updateOpening(op.id, 'h', parseFloat(e.target.value) || 0.2)}
                                      className="input-field" 
                                    />
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* BOTÓN GENERAL DE PANEL */}
                    <button 
                      type="button" 
                      onClick={() => handleGeneratePanel()}
                      className="btn-calculate"
                      style={{ marginTop: '1.5rem', background: 'linear-gradient(135deg, #df9c2c 0%, #a16207 100%)' }}
                    >
                      <Activity size={16} style={{ display: 'inline-block', verticalAlign: 'text-bottom', marginRight: '4px' }} />
                      Generar Panel
                    </button>
                  </>
                )}

                {/* VISTA FORMULARIO: SECCIONES */}
                {activeTab === 'secciones' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    <div>
                      <h3 className="form-group-title" style={{ fontSize: '0.95rem', marginBottom: '0.75rem' }}>
                        <Layers size={16} />
                        Secciones y Materiales
                      </h3>
                      
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: 'calc(100vh - 280px)', overflowY: 'auto', paddingRight: '4px' }}>
                        {[
                          { key: 'durmiente', label: 'Durmiente', color: '#df9c2c' },
                          { key: 'testero', label: 'Testero', color: '#df9c2c' },
                          { key: 'largo', label: 'Montante Largo', color: '#15c2ec' },
                          { key: 'corto', label: 'Montante Corto', color: '#a855f7' },
                          { key: 'jamba', label: 'Montante de Hueco (Jamba)', color: '#10b981' },
                          { key: 'dintel', label: 'Dintel', color: '#f97316' },
                          { key: 'alfeizar', label: 'Alfeizar', color: '#f97316' }
                        ].map((sec) => {
                          const config = draftSections[sec.key as keyof Sections];
                          return (
                            <div 
                              key={sec.key} 
                              style={{ 
                                padding: '0.75rem', 
                                borderRadius: '8px', 
                                background: 'rgba(255,255,255,0.02)', 
                                border: '1px solid var(--border-card)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.5rem'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: sec.color }}>
                                  {sec.label}
                                </span>
                              </div>
                              
                              <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                                <div className="input-container">
                                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Ancho b (mm)</label>
                                  <input 
                                    type="number" 
                                    placeholder="b" 
                                    value={config.b}
                                    onChange={(e) => updateSection(sec.key as keyof Sections, 'b', parseInt(e.target.value) || 90)}
                                    className="input-field"
                                    style={{ padding: '0.35rem 0.5rem', fontSize: '0.8rem' }}
                                  />
                                </div>
                                <div className="input-container">
                                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Canto h (mm)</label>
                                  <input 
                                    type="number" 
                                    placeholder="h" 
                                    value={config.h}
                                    onChange={(e) => updateSection(sec.key as keyof Sections, 'h', parseInt(e.target.value) || 140)}
                                    className="input-field"
                                    style={{ padding: '0.35rem 0.5rem', fontSize: '0.8rem' }}
                                  />
                                </div>
                              </div>
                              
                              <div className="input-container">
                                <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Material (Clase de madera)</label>
                                <select 
                                  value={config.material} 
                                  onChange={(e) => updateSection(sec.key as keyof Sections, 'material', e.target.value)}
                                  className="input-field"
                                  style={{ background: '#111928', color: '#fff', border: '1px solid var(--border-card)', padding: '0.35rem 0.5rem', fontSize: '0.8rem' }}
                                >
                                  <option value="C18">C18 (Madera Maciza C18)</option>
                                  <option value="C24">C24 (Madera Maciza C24)</option>
                                  <option value="C30">C30 (Madera Maciza C30)</option>
                                  <option value="GL24h">GL24h (Laminada GL24h)</option>
                                  <option value="GL28h">GL28h (Laminada GL28h)</option>
                                </select>
                              </div>
                              
                              <label className="checkbox-container" style={{ fontSize: '0.75rem', marginTop: '0.1rem' }}>
                                <input 
                                  type="checkbox" 
                                  checked={!!config.isDouble} 
                                  onChange={(e) => updateSection(sec.key as keyof Sections, 'isDouble', e.target.checked)} 
                                />
                                <span>¿Sección doble (2x)?</span>
                              </label>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    
                    <button 
                      type="submit" 
                      onClick={() => handleGeneratePanel()}
                      className="btn-calculate"
                      style={{ margin: 0, background: 'linear-gradient(135deg, #df9c2c 0%, #a16207 100%)' }}
                    >
                      <Activity size={16} style={{ display: 'inline-block', verticalAlign: 'text-bottom', marginRight: '4px' }} />
                      Actualizar Secciones
                    </button>
                  </div>
                )}

                {/* VISTA FORMULARIO: CARGAS */}
                {activeTab === 'cargas' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    
                    {/* Selector de Sub-pestañas de Cargas */}
                    <div style={{ display: 'flex', borderBottom: '1px solid var(--border-card)', paddingBottom: '0px', marginBottom: '0.25rem' }}>
                      <button
                        type="button"
                        className={`tab-btn ${cargasSubTab === 'generales' ? 'active' : ''}`}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: cargasSubTab === 'generales' ? 'var(--primary)' : 'var(--text-secondary)',
                          borderBottom: cargasSubTab === 'generales' ? '2px solid var(--primary)' : '2px solid transparent',
                          padding: '0.4rem 0.8rem',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                          transition: 'all 0.15s ease',
                          flex: 1
                        }}
                        onClick={() => setCargasSubTab('generales')}
                      >
                        Generales
                      </button>
                      <button
                        type="button"
                        className={`tab-btn ${cargasSubTab === 'viento' ? 'active' : ''}`}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: cargasSubTab === 'viento' ? 'var(--primary)' : 'var(--text-secondary)',
                          borderBottom: cargasSubTab === 'viento' ? '2px solid var(--primary)' : '2px solid transparent',
                          padding: '0.4rem 0.8rem',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                          transition: 'all 0.15s ease',
                          flex: 1
                        }}
                        onClick={() => setCargasSubTab('viento')}
                      >
                        Viento (CTE)
                      </button>
                    </div>

                    {cargasSubTab === 'generales' ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div>
                          <h3 className="form-group-title" style={{ fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                            <FolderTree size={14} />
                            Propiedades del Proyecto
                          </h3>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                            <div className="input-container">
                              <label htmlFor="serviceClassSelect">Clase de servicio (Humedad)</label>
                              <select 
                                id="serviceClassSelect" 
                                value={serviceClass} 
                                onChange={(e) => setServiceClass(parseInt(e.target.value) || 1)}
                                className="input-field"
                                style={{ background: '#111928', color: '#fff', border: '1px solid var(--border-card)', padding: '0.4rem' }}
                              >
                                <option value="1">Clase de Servicio 1 (Interior)</option>
                                <option value="2">Clase de Servicio 2 (Exterior protegido)</option>
                              </select>
                            </div>
                          </div>
                        </div>

                        <div style={{ borderTop: '1px solid var(--border-card)', paddingTop: '0.5rem' }}>
                          <h3 className="form-group-title" style={{ fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                            <Calculator size={14} />
                            Sobrecargas y Peso
                          </h3>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                            <div className="input-container">
                              <label htmlFor="deadLoadInput">Carga muerta cerramiento [kN/m²]</label>
                              <input 
                                id="deadLoadInput"
                                type="number"
                                step="0.05"
                                min="0"
                                value={additionalDeadLoad}
                                onChange={(e) => setAdditionalDeadLoad(parseFloat(e.target.value) || 0.0)}
                                className="input-field"
                              />
                            </div>
                            <div className="input-container">
                              <label htmlFor="liveLoadInput">Sobrecarga horiz. 1.2m [kN/m]</label>
                              <input 
                                id="liveLoadInput"
                                type="number"
                                step="0.1"
                                min="0"
                                value={horizontalLiveLoad}
                                onChange={(e) => setHorizontalLiveLoad(parseFloat(e.target.value) || 0.0)}
                                className="input-field"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div>
                          <h3 className="form-group-title" style={{ fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                            <Activity size={14} />
                            Acción de Viento (CTE DB-SE-AE)
                          </h3>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                            <div className="input-container">
                              <label htmlFor="windZoneSelect">Zona eólica</label>
                              <select 
                                id="windZoneSelect" 
                                value={windZone} 
                                onChange={(e) => setWindZone(e.target.value)}
                                className="input-field"
                                style={{ background: '#111928', color: '#fff', border: '1px solid var(--border-card)', padding: '0.4rem' }}
                              >
                                <option value="A">Zona A (qb = 0.42 kN/m²)</option>
                                <option value="B">Zona B (qb = 0.45 kN/m²)</option>
                                <option value="C">Zona C (qb = 0.52 kN/m²)</option>
                              </select>
                            </div>
                            <div className="input-container">
                              <label htmlFor="terrainCatSelect">Entorno (Aspereza)</label>
                              <select 
                                id="terrainCatSelect" 
                                value={terrainCategory} 
                                onChange={(e) => setTerrainCategory(e.target.value)}
                                className="input-field"
                                style={{ background: '#111928', color: '#fff', border: '1px solid var(--border-card)', padding: '0.4rem' }}
                              >
                                <option value="I">I (Borde costero/desierto)</option>
                                <option value="II">II (Llanura abierta)</option>
                                <option value="III">III (Zona rural arbolada)</option>
                                <option value="IV">IV (Zona urbana común)</option>
                                <option value="V">V (Zonas forestales / densas)</option>
                              </select>
                            </div>
                            <div className="form-row">
                              <div className="input-container">
                                <label htmlFor="buildingHeightInput">Altura total H_tot (m)</label>
                                <input 
                                  id="buildingHeightInput"
                                  type="number"
                                  step="0.5"
                                  min="1"
                                  max="100"
                                  value={buildingHeight}
                                  onChange={(e) => setBuildingHeight(parseFloat(e.target.value) || 10.0)}
                                  className="input-field"
                                />
                              </div>
                              <div className="input-container">
                                <label htmlFor="panelHeightInput">Altura panel H_pan (m)</label>
                                <input 
                                  id="panelHeightInput"
                                  type="number"
                                  step="0.1"
                                  min="0"
                                  max={buildingHeight}
                                  value={panelHeight}
                                  onChange={(e) => setPanelHeight(parseFloat(e.target.value) || 3.0)}
                                  className="input-field"
                                />
                              </div>
                            </div>
                            <div className="form-row">
                              <div className="input-container">
                                <label htmlFor="cpCoeffInput">Coef. presión Cpe,10</label>
                                <input 
                                  id="cpCoeffInput"
                                  type="number"
                                  step="0.05"
                                  min="-2.0"
                                  max="2.0"
                                  value={cpCoefficient}
                                  onChange={(e) => setCpCoefficient(parseFloat(e.target.value) || 0.8)}
                                  className="input-field"
                                />
                              </div>
                              <div className="input-container">
                                <label htmlFor="storyHeightInput">Altura piso Δz (m)</label>
                                <input 
                                  id="storyHeightInput"
                                  type="number"
                                  step="0.1"
                                  min="1.0"
                                  max="10.0"
                                  value={storyHeight}
                                  onChange={(e) => setStoryHeight(parseFloat(e.target.value) || 3.1)}
                                  className="input-field"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* VISTA FORMULARIO: RESULTADOS */}
                {activeTab === 'resultados' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    
                    {/* Botón de Cálculo de Estructura Completa y Toggles 3D */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '0.75rem', borderRadius: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-card)' }}>
                      <button
                        type="button"
                        onClick={handleExecuteCalculationGlobal}
                        disabled={isCalculating}
                        className="btn-calculate"
                        style={{
                          margin: 0,
                          background: 'linear-gradient(135deg, #df9c2c 0%, #a16207 100%)',
                          opacity: isCalculating ? 0.7 : 1,
                          cursor: isCalculating ? 'wait' : 'pointer',
                          width: '100%'
                        }}
                      >
                        <TrendingUp size={16} style={{ display: 'inline-block', verticalAlign: 'text-bottom', marginRight: '4px' }} />
                        {isCalculating ? 'Calculando...' : 'Calcular Estructura Completa'}
                      </button>
                      
                      {calcResult && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '0.75rem' }}>
                          <h5 style={{ fontSize: '0.8rem', color: '#fff', fontWeight: 600 }}>Visualización 3D:</h5>
                          
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                              <input
                                type="checkbox"
                                checked={showDeformed}
                                onChange={(e) => setShowDeformed(e.target.checked)}
                                style={{ cursor: 'pointer' }}
                              />
                              Ver Deformada
                            </label>
                            
                            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                              <input
                                type="checkbox"
                                checked={showMoments}
                                onChange={(e) => setShowMoments(e.target.checked)}
                                style={{ cursor: 'pointer' }}
                              />
                              Ver Momentos (My)
                            </label>
                            
                            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                              <input
                                type="checkbox"
                                checked={showShear}
                                onChange={(e) => setShowShear(e.target.checked)}
                                style={{ cursor: 'pointer' }}
                              />
                              Ver Cortantes (Vz)
                            </label>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '0.5rem' }}>
                            <h5 style={{ fontSize: '0.78rem', color: '#fff', fontWeight: 600 }}>Ver Cargas Activas:</h5>
                            
                            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                              <input
                                type="checkbox"
                                checked={showWindLoads}
                                onChange={(e) => setShowWindLoads(e.target.checked)}
                                style={{ cursor: 'pointer' }}
                              />
                              Cargas de Viento (Z)
                            </label>
                            
                            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                              <input
                                type="checkbox"
                                checked={showGravityLoads}
                                onChange={(e) => setShowGravityLoads(e.target.checked)}
                                style={{ cursor: 'pointer' }}
                              />
                              Cargas Gravitatorias (Y)
                            </label>
                            
                            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                              <input
                                type="checkbox"
                                checked={showLiveLoad}
                                onChange={(e) => setShowLiveLoad(e.target.checked)}
                                style={{ cursor: 'pointer' }}
                              />
                              Sobrecarga Horizontal (Z)
                            </label>
                          </div>

                          
                          <div style={{ marginTop: '0.5rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
                              <span>Escala Visual:</span>
                              <span>{displacementScale}x</span>
                            </div>
                            <input
                              type="range"
                              min="10"
                              max="1000"
                              value={displacementScale}
                              onChange={(e) => setDisplacementScale(Number(e.target.value))}
                              style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.1)', outline: 'none', borderRadius: '2px', cursor: 'pointer' }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {!selectedPieceId ? (
                      <div style={{ textAlign: 'center', padding: '1.5rem 1rem', color: 'var(--text-muted)', border: '1px dashed var(--border-card)', borderRadius: '8px' }}>
                        <AlertTriangle size={24} style={{ margin: '0 auto 0.5rem', color: 'var(--primary)' }} />
                        <p style={{ fontSize: '0.8rem', lineHeight: '1.4' }}>
                          {calcResult 
                            ? "Estructura calculada. Selecciona un montante en el visor 3D para ver sus comprobaciones y diagramas específicos."
                            : "Ningún montante seleccionado. Selecciona uno en el visor 3D para calcularlo individualmente, o pulsa el botón superior para calcular todo."
                          }
                        </p>
                      </div>
                    ) : (
                      (() => {
                        const piece = framingPieces.find(p => p.id === selectedPieceId);
                        if (!piece) return <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Elemento no válido.</p>;
                        
                        const isVertical = ['montante-largo', 'borde', 'jamba', 'montante-corto-sup', 'montante-corto-inf'].includes(piece.type);
                        if (!isVertical) {
                          return (
                            <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-muted)' }}>
                              <AlertTriangle size={24} style={{ margin: '0 auto 0.5rem', color: 'var(--danger)' }} />
                              <p style={{ fontSize: '0.85rem' }}>
                                Has seleccionado <strong>{piece.name}</strong>. Solo los montantes verticales (largo, de hueco/jamba, corto, borde) pueden analizarse estructuralmente.
                              </p>
                            </div>
                          );
                        }

                        const b_trib = getTributaryWidth(piece, framingPieces, activePanel.width);

                        let secKey: keyof Sections = 'largo';
                        if (piece.type === 'durmiente') secKey = 'durmiente';
                        else if (piece.type === 'testero') secKey = 'testero';
                        else if (piece.type === 'jamba') secKey = 'jamba';
                        else if (piece.type === 'dintel') secKey = 'dintel';
                        else if (piece.type === 'alfeizar') secKey = 'alfeizar';
                        else if (piece.type.startsWith('montante-corto')) secKey = 'corto';
                        else secKey = 'largo';
                        
                        const secConfig = activePanel.sections[secKey];
                        const pieceWoodClass = secConfig?.material || 'C24';
                        const pieceIsDouble = secConfig?.isDouble || false;

                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            
                            {/* Ficha técnica del elemento */}
                            <div style={{ padding: '0.75rem', borderRadius: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-card)' }}>
                              <h4 style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '0.85rem' }}>{piece.name}</h4>
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.4rem' }}>
                                <div>Sección: <strong style={{ color: '#fff' }}>{pieceIsDouble ? '2x ' : ''}{piece.sec_b}x{piece.sec_h} mm</strong></div>
                                <div>Longitud (L): <strong style={{ color: '#fff' }}>{piece.length.toFixed(2)} m</strong></div>
                                <div>Clase madera: <strong style={{ color: '#fff' }}>{pieceWoodClass}</strong></div>
                                <div>Ancho trib. (b<sub>trib</sub>): <strong style={{ color: 'var(--secondary)' }}>{(b_trib * 1000).toFixed(0)} mm</strong></div>
                              </div>
                            </div>

                            {/* Botón de calcular */}
                            <button
                              type="button"
                              onClick={handleExecuteCalculation}
                              disabled={isCalculating}
                              className="btn-calculate"
                              style={{ 
                                margin: 0, 
                                background: 'linear-gradient(135deg, #df9c2c 0%, #a16207 100%)', 
                                opacity: isCalculating ? 0.7 : 1,
                                cursor: isCalculating ? 'wait' : 'pointer'
                              }}
                            >
                              <TrendingUp size={16} style={{ display: 'inline-block', verticalAlign: 'text-bottom', marginRight: '4px' }} />
                              {isCalculating ? 'Calculando...' : 'Ejecutar Cálculo Estructural'}
                            </button>

                            {/* Error de cálculo */}
                            {calcError && (
                              <div style={{ padding: '0.75rem', borderRadius: '8px', background: 'rgba(244, 63, 94, 0.08)', border: '1px solid var(--danger)', color: 'var(--danger)', fontSize: '0.8rem', lineHeight: '1.4' }}>
                                {calcError}
                              </div>
                            )}

                            {/* RESULTADO EXITOSO DE CÁLCULO */}
                            {calcResult && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                
                                {/* Banner de estado general */}
                                <div 
                                  style={{ 
                                    padding: '0.75rem', 
                                    borderRadius: '8px', 
                                    textAlign: 'center', 
                                    fontWeight: 700, 
                                    fontSize: '1rem',
                                    color: '#fff',
                                    textShadow: '0 1px 2px rgba(0,0,0,0.5)',
                                    background: calcResult.overall_status === 'PASS' 
                                      ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.8) 0%, rgba(5, 150, 105, 0.8) 100%)' 
                                      : 'linear-gradient(135deg, rgba(244, 63, 94, 0.8) 0%, rgba(225, 29, 72, 0.8) 100%)',
                                    border: calcResult.overall_status === 'PASS' 
                                      ? '1px solid #10b981' 
                                      : '1px solid #f43f5e',
                                    boxShadow: calcResult.overall_status === 'PASS' 
                                      ? '0 0 10px rgba(16, 185, 129, 0.2)' 
                                      : '0 0 10px rgba(244, 63, 94, 0.2)'
                                  }}
                                >
                                  {calcResult.overall_status === 'PASS' ? '✓ CUMPLE (PASS)' : '✗ NO CUMPLE (FAIL)'}
                                </div>

                                {/* Acciones resultantes */}
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-card)', borderRadius: '8px', padding: '0.5rem' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                                    <span>Presión del viento q<sub>e</sub>:</span>
                                    <strong style={{ color: '#fff' }}>{calcResult.wind_pressure_qe.toFixed(2)} kN/m²</strong>
                                  </div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                                    <span>Carga lineal de viento p<sub>w</sub>:</span>
                                    <strong style={{ color: '#fff' }}>{calcResult.wind_linear_load_pw.toFixed(2)} kN/m</strong>
                                  </div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                                    <span>Momento flector máx. M<sub>Ed</sub>:</span>
                                    <strong style={{ color: 'var(--primary)' }}>{calcResult.max_moment.toFixed(3)} kNm</strong>
                                  </div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                                    <span>Esfuerzo cortante máx. V<sub>Ed</sub>:</span>
                                    <strong style={{ color: 'var(--secondary)' }}>{calcResult.max_shear.toFixed(3)} kN</strong>
                                  </div>
                                </div>

                                {/* Tabla detallada de comprobaciones */}
                                <div style={{ overflowX: 'auto', border: '1px solid var(--border-card)', borderRadius: '8px' }}>
                                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.72rem', textAlign: 'left' }}>
                                    <thead>
                                      <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid var(--border-card)' }}>
                                        <th style={{ padding: '0.4rem 0.5rem', color: 'var(--text-muted)' }}>Criterio</th>
                                        <th style={{ padding: '0.4rem 0.5rem', color: 'var(--text-muted)' }}>Ratio</th>
                                        <th style={{ padding: '0.4rem 0.5rem', color: 'var(--text-muted)', textAlign: 'right' }}>Estado</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {Object.entries(calcResult.checks).map(([key, check]: [string, any]) => {
                                        let name = key;
                                        if (key === 'flexion') name = 'Flexión';
                                        else if (key === 'shear') name = 'Cortante';
                                        else if (key === 'stability') name = 'Pandeo';
                                        else if (key === 'deflection_inst') name = 'Flecha Inst.';
                                        else if (key === 'deflection_fin') name = 'Flecha Final';

                                        return (
                                          <tr key={key} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                                            <td style={{ padding: '0.4rem 0.5rem', fontWeight: 500 }}>{name}</td>
                                            <td style={{ padding: '0.4rem 0.5rem', color: check.ratio > 1 ? 'var(--danger)' : '#fff' }}>
                                              {(check.ratio * 100).toFixed(0)}%
                                            </td>
                                            <td 
                                              style={{ 
                                                padding: '0.4rem 0.5rem', 
                                                textAlign: 'right',
                                                fontWeight: 600,
                                                color: check.status === 'PASS' ? 'var(--success)' : 'var(--danger)' 
                                              }}
                                            >
                                              {check.status}
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>

                                {/* Diagramas estructurales */}
                                <div style={{ marginTop: '0.5rem' }}>
                                  <h4 style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>
                                    Diagramas Estructurales
                                  </h4>
                                  {renderSVGChart('Momento Flector (M)', calcResult.diagram_y, calcResult.diagram_M, '#df9c2c', 'kNm')}
                                  {renderSVGChart('Esfuerzo Cortante (V)', calcResult.diagram_y, calcResult.diagram_V, '#15c2ec', 'kN')}
                                  {renderSVGChart('Flecha Horizontal (w)', calcResult.diagram_y, calcResult.diagram_defl, '#a855f7', 'mm')}
                                </div>

                              </div>
                            )}

                          </div>
                        );
                      })()
                    )}
                  </div>
                )}

                {/* VISTA FORMULARIO: AJUSTES */}
                {activeTab === 'ajustes' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    <h3 className="form-group-title" style={{ fontSize: '0.95rem' }}>
                      <Maximize2 size={16} />
                      Ajustes de Renderizado
                    </h3>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      <label className="checkbox-container">
                        <input 
                          type="checkbox" 
                          checked={showGridGuides} 
                          onChange={(e) => setShowGridGuides(e.target.checked)} 
                        />
                        <span>Mostrar rejilla de referencia Z=0</span>
                      </label>

                      <div className="input-container" style={{ marginTop: '0.5rem' }}>
                        <label>Controles de Orientación Rápida</label>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '0.25rem' }}>
                          <button
                            type="button"
                            onClick={() => { setRotX(15); setRotY(-20); }}
                            className="tab-btn"
                            style={{ padding: '0.4rem', fontSize: '0.75rem', textAlign: 'center' }}
                          >
                            Isométrica Estándar
                          </button>
                          <button
                            type="button"
                            onClick={() => { setRotX(0); setRotY(0); }}
                            className="tab-btn"
                            style={{ padding: '0.4rem', fontSize: '0.75rem', textAlign: 'center' }}
                          >
                            Vista Frontal (2D)
                          </button>
                          <button
                            type="button"
                            onClick={() => { setRotX(0); setRotY(90); }}
                            className="tab-btn"
                            style={{ padding: '0.4rem', fontSize: '0.75rem', textAlign: 'center' }}
                          >
                            Vista Lateral
                          </button>
                          <button
                            type="button"
                            onClick={() => { setRotX(90); setRotY(0); }}
                            className="tab-btn"
                            style={{ padding: '0.4rem', fontSize: '0.75rem', textAlign: 'center' }}
                          >
                            Vista Planta
                          </button>
                        </div>
                      </div>

                      <div className="input-container" style={{ borderTop: '1px solid var(--border-card)', paddingTop: '0.75rem', marginTop: '0.5rem' }}>
                        <label>Modo de Visualización 3D</label>
                        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
                          <button
                            type="button"
                            onClick={() => setModelMode('solid')}
                            className={`tab-btn ${modelMode === 'solid' ? 'active' : ''}`}
                            style={{ flex: 1, padding: '0.4rem', fontSize: '0.75rem', textAlign: 'center' }}
                          >
                            Sólido
                          </button>
                          <button
                            type="button"
                            onClick={() => setModelMode('wireframe')}
                            className={`tab-btn ${modelMode === 'wireframe' ? 'active' : ''}`}
                            style={{ flex: 1, padding: '0.4rem', fontSize: '0.75rem', textAlign: 'center' }}
                          >
                            Alámbrico
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

              </div>
            </aside>

        {/* GRAPHICAL VIEWER */}
        <main className="results-section">
          {validationError && (
            <div className="glass-card" style={{ borderColor: 'var(--danger)', display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
              <AlertTriangle className="text-danger" style={{ color: 'var(--danger)', flexShrink: 0 }} size={24} />
              <div>
                <h4 style={{ color: 'var(--danger)', fontWeight: 600 }}>Geometría Inválida</h4>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>{validationError}</p>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Corrige los datos y haz clic en "Generar Panel".</span>
              </div>
            </div>
          )}

          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', position: 'relative' }}>
            {/* Cabecera de Pestañas Principales de la Ventana Gráfica */}
            <div className="tab-header" style={{ display: 'flex', gap: '0.25rem', borderBottom: '1px solid var(--border-card)', paddingBottom: '0px', marginBottom: '0.75rem', overflowX: 'auto' }}>
              <button
                type="button"
                className={`tab-btn ${activeGraphTab === '3d' ? 'active' : ''}`}
                style={{
                  background: 'none',
                  border: 'none',
                  color: activeGraphTab === '3d' ? 'var(--primary)' : 'var(--text-secondary)',
                  borderBottom: activeGraphTab === '3d' ? '2px solid var(--primary)' : '2px solid transparent',
                  padding: '0.5rem 1rem',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  transition: 'all 0.2s ease',
                  whiteSpace: 'nowrap'
                }}
                onClick={() => setActiveGraphTab('3d')}
              >
                🔮 Modelo 3D
              </button>
              <button
                type="button"
                className={`tab-btn ${activeGraphTab === 'viento' ? 'active' : ''}`}
                style={{
                  background: 'none',
                  border: 'none',
                  color: activeGraphTab === 'viento' ? 'var(--primary)' : 'var(--text-secondary)',
                  borderBottom: activeGraphTab === 'viento' ? '2px solid var(--primary)' : '2px solid transparent',
                  padding: '0.5rem 1rem',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  transition: 'all 0.2s ease',
                  whiteSpace: 'nowrap'
                }}
                onClick={() => setActiveGraphTab('viento')}
              >
                💨 Acción de Viento
              </button>
              {openDiagramTabs.map(pieceId => {
                const piece = framingPieces.find(p => p.id === pieceId);
                const name = piece ? piece.name : `Pieza ${pieceId}`;
                return (
                  <div 
                    key={`tab-${pieceId}`}
                    style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      background: 'none',
                      borderBottom: activeGraphTab === `diagram-${pieceId}` ? '2px solid var(--primary)' : '2px solid transparent',
                      transition: 'all 0.2s ease',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <button
                      type="button"
                      className={`tab-btn ${activeGraphTab === `diagram-${pieceId}` ? 'active' : ''}`}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: activeGraphTab === `diagram-${pieceId}` ? 'var(--primary)' : 'var(--text-secondary)',
                        padding: '0.5rem 0.5rem 0.5rem 1rem',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        transition: 'all 0.2s ease'
                      }}
                      onClick={() => {
                        setActiveGraphTab(`diagram-${pieceId}`);
                        setSelectedPieceId(pieceId);
                      }}
                    >
                      📊 {name}
                    </button>
                    <button
                      type="button"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        padding: '0.5rem 0.75rem 0.5rem 0.25rem',
                        fontSize: '0.9rem',
                        fontWeight: 700,
                        transition: 'color 0.2s ease'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.color = 'var(--danger)'}
                      onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                      onClick={(e) => {
                        e.stopPropagation();
                        const updated = openDiagramTabs.filter(id => id !== pieceId);
                        setOpenDiagramTabs(updated);
                        if (activeGraphTab === `diagram-${pieceId}`) {
                          setActiveGraphTab(updated.length > 0 ? `diagram-${updated[updated.length - 1]}` : '3d');
                        }
                      }}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>

            {activeGraphTab === '3d' && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 className="summary-title" style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Maximize2 size={16} />
                    Ventana Gráfica 3D (Vista Isométrica Capped)
                  </h3>
                  
                  {/* Leyenda de Colores */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.72rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#df9c2c' }}></span>
                      <span>Durmiente/Testero</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#15c2ec' }}></span>
                      <span>M. Largo</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#a855f7' }}></span>
                      <span>M. Corto</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#10b981' }}></span>
                      <span>M. Hueco</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#f97316' }}></span>
                      <span>Dintel/Alfeizar</span>
                    </div>
                  </div>
                </div>

            {/* LIENZO DE RENDERIZADO 3D (SVG) */}
            <div style={{ background: 'rgba(11, 15, 25, 0.65)', borderRadius: '12px', border: '1px solid var(--border-card)', overflow: 'hidden', display: 'flex', justifyContent: 'center', alignItems: 'center', boxShadow: 'inset 0 0 20px rgba(0,0,0,0.8)' }}>
              <svg 
                width="100%" 
                height={svgHeight} 
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                style={{ userSelect: 'none', cursor: isDragging ? 'grabbing' : 'grab' }}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUpOrLeave}
                onMouseLeave={handleMouseUpOrLeave}
                onWheel={handleWheel}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleMouseUpOrLeave}
              >
                <rect width={svgWidth} height={svgHeight} fill="none" />

                {/* 1. Dibujar contorno del panel en el plano central Z=0 como guía 3D */}
                {(() => {
                  const p00 = project3D({ x: 0, y: 0, z: 0 });
                  const p10 = project3D({ x: activePanel.width, y: 0, z: 0 });
                  const p11 = project3D({ x: activePanel.width, y: activePanel.height, z: 0 });
                  const p01 = project3D({ x: 0, y: activePanel.height, z: 0 });
                  return (
                    <polygon
                      points={`${p00.x},${p00.y} ${p10.x},${p10.y} ${p11.x},${p11.y} ${p01.x},${p01.y}`}
                      fill="rgba(255, 255, 255, 0.005)"
                      stroke="rgba(255,255,255,0.08)"
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                    />
                  );
                })()}

                {/* 2. Dibujar Huecos (Planos translúcidos transparentes en Z=0 antes de las piezas) */}
                {!validationError && activePanel.openings.map((op) => {
                  const points = getOpeningOutlinePoints(op);
                  return (
                    <polygon
                      key={`opening-plane-${op.id}`}
                      points={points}
                      fill="rgba(21, 194, 236, 0.05)"
                      stroke="rgba(21, 194, 236, 0.4)"
                      strokeWidth={2}
                      style={{ filter: 'drop-shadow(0 0 4px rgba(21, 194, 236, 0.15))' }}
                    />
                  );
                })}

                {/* 3. Renderizar las Caras 3D o Ejes en Modo Alámbrico */}
                {modelMode === 'solid' ? (
                  renderableFaces.map(({ piece, face }, faceIdx) => {
                    const isSelected = selectedPieceId === piece.id;
                    const isHovered = hoveredPiece?.id === piece.id;

                    // Obtener color base de la pieza y aplicar sombreado
                    const baseColor = getPieceBaseColor(piece.type, isSelected);
                    const shadedColor = getShadedColor(baseColor, face.shading);

                    // Convertir puntos de la cara a SVG
                    const pointsStr = face.vertices.map(p => `${p.x},${p.y}`).join(' ');

                    return (
                      <g 
                        key={`face-${piece.id}-${face.type}-${faceIdx}`}
                        onMouseEnter={() => setHoveredPiece(piece)}
                        onMouseLeave={() => setHoveredPiece(null)}
                        onClick={() => setSelectedPieceId(isSelected ? null : piece.id)}
                        onContextMenu={(e) => handlePieceContextMenu(e, piece.id)}
                        style={{ cursor: 'pointer' }}
                      >
                        <polygon
                          points={pointsStr}
                          fill={shadedColor}
                          stroke={getShadedColor(baseColor, face.shading * 0.75)} // Contorno ligeramente más oscuro
                          strokeWidth={0.5}
                          style={{
                            transition: 'fill 0.12s ease, stroke 0.12s ease',
                            opacity: isHovered ? 0.95 : 0.9,
                            filter: isSelected ? 'drop-shadow(0 0 1px var(--primary))' : 'none'
                          }}
                        />
                      </g>
                    );
                  })
                ) : (
                  framingPieces.map((piece) => {
                    const isSelected = selectedPieceId === piece.id;
                    const isHovered = hoveredPiece?.id === piece.id;
                    const baseColor = getPieceBaseColor(piece.type, isSelected);
                    const { start, end } = getPieceAxisLine(piece);

                    return (
                      <g
                        key={`axis-${piece.id}`}
                        onMouseEnter={() => setHoveredPiece(piece)}
                        onMouseLeave={() => setHoveredPiece(null)}
                        onClick={() => setSelectedPieceId(isSelected ? null : piece.id)}
                        onContextMenu={(e) => handlePieceContextMenu(e, piece.id)}
                        style={{ cursor: 'pointer' }}
                      >
                        {/* Hitbox más ancha invisible para hover/click facil */}
                        <line
                          x1={start.x}
                          y1={start.y}
                          x2={end.x}
                          y2={end.y}
                          stroke="transparent"
                          strokeWidth={14}
                        />
                        {/* Línea de eje visible */}
                        <line
                          x1={start.x}
                          y1={start.y}
                          x2={end.x}
                          y2={end.y}
                          stroke={baseColor}
                          strokeWidth={isHovered ? 4.5 : 2.5}
                          style={{
                            transition: 'stroke-width 0.12s ease',
                            filter: isSelected ? 'drop-shadow(0 0 4px var(--primary))' : 'none',
                            strokeDasharray: piece.type.startsWith('montante-corto') ? '4 3' : 'none'
                          }}
                        />
                        {/* Nodos circulares en los extremos */}
                        <circle 
                          cx={start.x} 
                          cy={start.y} 
                          r={isHovered ? 4.5 : 3} 
                          fill={baseColor}
                          style={{ transition: 'r 0.12s ease' }} 
                        />
                        <circle 
                          cx={end.x} 
                          cy={end.y} 
                          r={isHovered ? 4.5 : 3} 
                          fill={baseColor}
                          style={{ transition: 'r 0.12s ease' }} 
                        />
                      </g>
                    );
                  })
                )}

                {/* 4. Dibujar Deformadas y Diagramas 3D de toda la estructura */}
                {calcResult?.all_pieces_results && (() => {
                  const maxM = (() => {
                    let m = 0.001;
                    Object.values(calcResult.all_pieces_results).forEach((r: any) => {
                      r.diagram_M.forEach((v: number) => {
                        if (Math.abs(v) > m) m = Math.abs(v);
                      });
                    });
                    return m;
                  })();

                  const maxV = (() => {
                    let vMax = 0.001;
                    Object.values(calcResult.all_pieces_results).forEach((r: any) => {
                      r.diagram_V.forEach((v: number) => {
                        if (Math.abs(v) > vMax) vMax = Math.abs(v);
                      });
                    });
                    return vMax;
                  })();

                  return (
                    <g key="structural-overlays">
                      {framingPieces.map((piece) => {
                        const pRes = calcResult.all_pieces_results[piece.id];
                        if (!pRes) return null;

                        // 1. Dibujar Forma Deformada
                        let deformedPolyline = null;
                        if (showDeformed) {
                          const deformedPoints = pRes.diagram_x.map((_: any, i: number) => {
                            const x_d = pRes.diagram_x[i] + (pRes.diagram_dx[i] / 1000) * displacementScale;
                            const y_d = pRes.diagram_y[i] + (pRes.diagram_dy[i] / 1000) * displacementScale;
                            const z_d = pRes.diagram_z[i] + (pRes.diagram_dz[i] / 1000) * displacementScale;
                            const pt = project3D({ x: x_d, y: y_d, z: z_d });
                            return `${pt.x},${pt.y}`;
                          }).join(' ');

                          deformedPolyline = (
                            <polyline
                              key={`deformed-${piece.id}`}
                              points={deformedPoints}
                              fill="none"
                              stroke="#22c55e"
                              strokeWidth={2}
                              strokeDasharray="4 3"
                              style={{ pointerEvents: 'none' }}
                            />
                          );
                        }

                        // 2. Dibujar Diagrama de Momentos
                        let momentDiagram = null;
                        if (showMoments) {
                          const diagPoints: string[] = [];
                          const axisPoints: string[] = [];

                          pRes.diagram_x.forEach((_: any, i: number) => {
                            const x_val = pRes.diagram_x[i];
                            const y_val = pRes.diagram_y[i];
                            const M_val = pRes.diagram_M[i];

                            const offset_z = (M_val / maxM) * 0.25 * (displacementScale / 100);

                            const ptDiag = project3D({ x: x_val, y: y_val, z: offset_z });
                            const ptAxis = project3D({ x: x_val, y: y_val, z: 0 });

                            diagPoints.push(`${ptDiag.x},${ptDiag.y}`);
                            axisPoints.unshift(`${ptAxis.x},${ptAxis.y}`);
                          });

                          const polyPoints = [...diagPoints, ...axisPoints].join(' ');

                          momentDiagram = (
                            <g key={`moment-group-${piece.id}`} style={{ pointerEvents: 'none' }}>
                              <polygon
                                points={polyPoints}
                                fill="rgba(239, 68, 68, 0.15)"
                                stroke="none"
                                style={{ transition: 'points 0.12s ease' }}
                              />
                              <polyline
                                points={diagPoints.join(' ')}
                                fill="none"
                                stroke="#ef4444"
                                strokeWidth={1.5}
                                style={{ transition: 'points 0.12s ease' }}
                              />
                            </g>
                          );
                        }

                        // 3. Dibujar Diagrama de Cortantes
                        let shearDiagram = null;
                        if (showShear) {
                          const diagPoints: string[] = [];
                          const axisPoints: string[] = [];

                          pRes.diagram_x.forEach((_: any, i: number) => {
                            const x_val = pRes.diagram_x[i];
                            const y_val = pRes.diagram_y[i];
                            const V_val = pRes.diagram_V[i];

                            const offset_z = (V_val / maxV) * 0.25 * (displacementScale / 100);

                            const ptDiag = project3D({ x: x_val, y: y_val, z: offset_z });
                            const ptAxis = project3D({ x: x_val, y: y_val, z: 0 });

                            diagPoints.push(`${ptDiag.x},${ptDiag.y}`);
                            axisPoints.unshift(`${ptAxis.x},${ptAxis.y}`);
                          });

                          const polyPoints = [...diagPoints, ...axisPoints].join(' ');

                          shearDiagram = (
                            <g key={`shear-group-${piece.id}`} style={{ pointerEvents: 'none' }}>
                              <polygon
                                points={polyPoints}
                                fill="rgba(59, 130, 246, 0.15)"
                                stroke="none"
                                style={{ transition: 'points 0.12s ease' }}
                              />
                              <polyline
                                points={diagPoints.join(' ')}
                                fill="none"
                                stroke="#3b82f6"
                                strokeWidth={1.5}
                                style={{ transition: 'points 0.12s ease' }}
                              />
                            </g>
                          );
                        }

                        return (
                          <g key={`overlays-${piece.id}`}>
                            {deformedPolyline}
                            {momentDiagram}
                            {shearDiagram}
                          </g>
                        );
                      })}
                    </g>
                  );
                })()}

                {/* 5. Dibujar Flechas de Cargas */}
                {(() => {
                  const qe = calcResult?.wind_pressure_qe || 0.6;
                  const windArrows: any[] = [];
                  const gravityArrows: any[] = [];
                  const liveArrows: any[] = [];

                  framingPieces.forEach((piece) => {
                    const { start, end } = getPieceAxisLine3D(piece);
                    
                    const b_trib = ['durmiente', 'testero', 'dintel', 'alfeizar'].includes(piece.type)
                      ? 0
                      : getTributaryWidth(piece, framingPieces, activePanel.width);
                    
                    // 1. Cargas de Viento (dirección Z)
                    if (showWindLoads && b_trib > 0) {
                      const pw = qe * b_trib;
                      const arrowLen = 0.15 + (pw / 0.6) * 0.25;
                      
                      const numArrows = 3;
                      for (let k = 1; k <= numArrows; k++) {
                        const t = k / (numArrows + 1);
                        const px = start.x + (end.x - start.x) * t;
                        const py = start.y + (end.y - start.y) * t;
                        const pz = start.z + (end.z - start.z) * t;
                        
                        const arrow = renderArrow3D(px, py, pz - arrowLen, px, py, pz, '#06b6d4', 2);
                        if (arrow) windArrows.push(arrow);
                      }
                    }

                    // 2. Cargas Gravitatorias (dirección -Y)
                    if (showGravityLoads) {
                      let secKey: keyof Sections = 'largo';
                      if (piece.type === 'durmiente') secKey = 'durmiente';
                      else if (piece.type === 'testero') secKey = 'testero';
                      else if (piece.type === 'jamba') secKey = 'jamba';
                      else if (piece.type === 'dintel') secKey = 'dintel';
                      else if (piece.type === 'alfeizar') secKey = 'alfeizar';
                      else if (piece.type.startsWith('montante-corto')) secKey = 'corto';

                      const config = activePanel.sections[secKey];
                      const b_m = config.b / 1000;
                      const h_m = config.h / 1000;
                      const isDouble = config.isDouble ? 2.0 : 1.0;
                      const wood_sw = isDouble * b_m * h_m * 4.2;
                      const dead_lin = additionalDeadLoad * b_trib;
                      const pg = wood_sw + dead_lin;
                      
                      const arrowLen = 0.15 + (pg / 1.0) * 0.25;
                      
                      const numArrows = piece.length > 2.0 ? 3 : 2;
                      for (let k = 1; k <= numArrows; k++) {
                        const t = k / (numArrows + 1);
                        const px = start.x + (end.x - start.x) * t;
                        const py = start.y + (end.y - start.y) * t;
                        const pz = start.z + (end.z - start.z) * t;
                        
                        const arrow = renderArrow3D(px, py + arrowLen, pz, px, py, pz, '#f97316', 1.5);
                        if (arrow) gravityArrows.push(arrow);
                      }
                    }

                    // 3. Sobrecarga Horizontal puntual a 1.2m
                    if (showLiveLoad && b_trib > 0) {
                      const yMin = Math.min(start.y, end.y);
                      const yMax = Math.max(start.y, end.y);
                      if (yMin <= 1.2 && yMax >= 1.2) {
                        const px = start.x;
                        const arrowLen = 0.4;
                        const arrow = renderArrow3D(px, 1.2, -arrowLen, px, 1.2, 0, '#d946ef', 2.5);
                        if (arrow) liveArrows.push(arrow);
                      }
                    }
                  });

                  return (
                    <g key="structural-loads" style={{ pointerEvents: 'none' }}>
                      {windArrows}
                      {gravityArrows}
                      {liveArrows}
                    </g>
                  );
                })()}
              </svg>
            </div>

            {/* CONTROLES DE MODO DE MODELO */}
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', marginTop: '0.25rem', marginBottom: '0.25rem' }}>
              <button
                type="button"
                onClick={() => setModelMode('solid')}
                className={`tab-btn ${modelMode === 'solid' ? 'active' : ''}`}
                style={{ padding: '0.4rem 1.2rem', fontSize: '0.85rem' }}
              >
                Modelo Sólido
              </button>
              <button
                type="button"
                onClick={() => setModelMode('wireframe')}
                className={`tab-btn ${modelMode === 'wireframe' ? 'active' : ''}`}
                style={{ padding: '0.4rem 1.2rem', fontSize: '0.85rem' }}
              >
                Modelo Alámbrico
              </button>
            </div>

            {/* DETALLES DE LA PIEZA SELECCIONADA O FLOTANTE */}
            <div 
              style={{ 
                minHeight: '85px', 
                border: '1px solid var(--border-card)', 
                borderRadius: '8px', 
                padding: '0.75rem',
                background: 'rgba(255,255,255,0.01)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              {hoveredPiece ? (
                <div>
                  <h4 style={{ color: 'var(--primary)', fontWeight: 600 }}>{hoveredPiece.name}</h4>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                    Sección (b x h): <strong style={{ color: '#fff' }}>{hoveredPiece.sec_b} x {hoveredPiece.sec_h} mm</strong> | 
                    Posición X: <strong style={{ color: '#fff' }}>{hoveredPiece.x.toFixed(3)} m</strong> | 
                    Posición Y: <strong style={{ color: '#fff' }}>{hoveredPiece.y.toFixed(3)} m</strong> | 
                    Longitud: <strong style={{ color: 'var(--secondary)' }}>{(hoveredPiece.length * 1000).toFixed(0)} mm</strong>
                  </p>
                </div>
              ) : selectedPieceId ? (
                (() => {
                  const piece = framingPieces.find(p => p.id === selectedPieceId);
                  if (!piece) return <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Elemento no encontrado.</p>;
                  return (
                    <div>
                      <h4 style={{ color: 'var(--primary)', fontWeight: 600 }}>{piece.name} (Seleccionado)</h4>
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                        Sección (b x h): <strong style={{ color: '#fff' }}>{piece.sec_b} x {piece.sec_h} mm</strong> | 
                        Posición X: <strong style={{ color: '#fff' }}>{piece.x.toFixed(3)} m</strong> | 
                        Posición Y: <strong style={{ color: '#fff' }}>{piece.y.toFixed(3)} m</strong> | 
                        Longitud: <strong style={{ color: 'var(--secondary)' }}>{(piece.length * 1000).toFixed(0)} mm</strong>
                      </p>
                    </div>
                  );
                })()
              ) : (
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  Haz clic y arrastra con el ratón directamente sobre el visor para orbitar la vista 3D. Pasa el ratón sobre un elemento para ver su longitud de corte en mm.
                </p>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', padding: '0.4rem', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '4px', fontSize: '0.72rem', color: 'var(--text-secondary)', minWidth: '130px', textAlign: 'right' }}>
                <div>Total piezas: <strong>{framingPieces.length}</strong></div>
                <div>Rotación Y: <strong>{rotY.toFixed(0)}°</strong> | Rotación X: <strong>{rotX.toFixed(0)}°</strong></div>
                <div>Modulado: <strong>{activePanel.invertSpacing ? 'Dcha-Izda' : 'Izda-Dcha'}</strong></div>
              </div>
            </div>
          </>
        )}

        {/* 2. PESTAÑA: ACCIÓN DE VIENTO (CTE) */}
        {activeGraphTab === 'viento' && (() => {
          const zPoints: number[] = [];
          let curZ = 0;
          while (curZ < buildingHeight - 0.01) {
            zPoints.push(curZ);
            curZ += storyHeight;
          }
          zPoints.push(buildingHeight);

          const panelWind = getWindParamsForZ(panelHeight);
          
          const curvePts: { z: number; p: number }[] = [];
          const steps = 50;
          for (let i = 0; i <= steps; i++) {
            const z = (i / steps) * buildingHeight;
            const { qe } = getWindParamsForZ(z);
            curvePts.push({ z, p: qe });
          }

          const svgW = 460;
          const svgH = 440;
          const padL = 75;
          const padR = 30;
          const padT = 30;
          const padB = 45;
          
          const plotW = svgW - padL - padR;
          const plotH = svgH - padT - padB;

          const allPs = curvePts.map(pt => Math.abs(pt.p));
          const maxP = Math.max(...allPs, 0.5);
          const pLimit = maxP * 1.15;

          const mapWindPt = (pVal: number, zVal: number) => {
            const x = padL + (Math.abs(pVal) / pLimit) * plotW;
            const y = svgH - padB - (zVal / buildingHeight) * plotH;
            return { x, y };
          };

          return (
            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', minHeight: '480px' }}>
              
              <div style={{ flex: '1 1 320px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                
                <div style={{ padding: '0.85rem', borderRadius: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-card)' }}>
                  <h4 style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '0.9rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <TrendingUp size={16} /> Parámetros del Coeficiente de Exposición (c<sub>e</sub>)
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    <div>Zona Eólica: <strong style={{ color: '#fff' }}>Zona {windZone} (q<sub>b</sub> = {qbDict[windZone] || 0.42} kN/m²)</strong></div>
                    <div>Categoría Terreno: <strong style={{ color: '#fff' }}>Categoría {terrainCategory} (k<sub>r</sub> = {panelWind.k_kr}, z<sub>0</sub> = {panelWind.z0}m, z<sub>min</sub> = {panelWind.zmin}m)</strong></div>
                    <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '0.4rem', marginTop: '0.2rem' }}>
                      Fórmula CTE DB-SE-AE (Artículo 3.3.3):
                      <div style={{ fontFamily: 'monospace', background: '#0b0f19', padding: '0.4rem', borderRadius: '4px', marginTop: '0.25rem', color: 'var(--secondary)', lineHeight: '1.4' }}>
                        F = k<sub>r</sub> * ln(max(z, z<sub>min</sub>) / z<sub>0</sub>) = {panelWind.F.toFixed(4)}<br/>
                        c<sub>e</sub>(z) = F * (F + 7 * k<sub>r</sub>) = {panelWind.ce.toFixed(4)}
                      </div>
                    </div>
                    <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '0.4rem', marginTop: '0.2rem', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <div>Altura análisis: <strong style={{ color: '#fff' }}>z_panel = {panelHeight.toFixed(2)} m</strong> (sobre altura total de {buildingHeight.toFixed(2)}m)</div>
                      <div>Presión de viento resultante: <strong style={{ color: 'var(--primary)', fontSize: '0.85rem' }}>q<sub>e</sub> = q<sub>b</sub> * c<sub>e</sub> * C<sub>pe,10</sub> = {panelWind.qe.toFixed(3)} kN/m²</strong></div>
                    </div>
                  </div>
                </div>

                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <h4 style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>Parámetros de carga superficial</h4>
                  <div style={{ overflowY: 'auto', maxHeight: '250px', border: '1px solid var(--border-card)', borderRadius: '6px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid var(--border-card)', position: 'sticky', top: 0, zIndex: 1 }}>
                          <th style={{ padding: '0.4rem 0.5rem', color: 'var(--text-muted)' }}>núm.</th>
                          <th style={{ padding: '0.4rem 0.5rem', color: 'var(--text-muted)' }}>Z [m]</th>
                          <th style={{ padding: '0.4rem 0.5rem', color: 'var(--text-muted)' }}>ΔZ [m]</th>
                          <th style={{ padding: '0.4rem 0.5rem', color: 'var(--text-muted)' }}>p [kN/m²]</th>
                        </tr>
                      </thead>
                      <tbody>
                        {zPoints.map((z, idx) => {
                          const dz = idx === 0 ? 0 : z - zPoints[idx - 1];
                          const { qe } = getWindParamsForZ(z);
                          return (
                            <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)', background: idx % 2 === 0 ? 'rgba(255,255,255,0.01)' : 'transparent' }}>
                              <td style={{ padding: '0.35rem 0.5rem', color: 'var(--text-muted)' }}>{idx + 1}</td>
                              <td style={{ padding: '0.35rem 0.5rem', fontWeight: 500 }}>{z.toFixed(3)}</td>
                              <td style={{ padding: '0.35rem 0.5rem', color: 'var(--text-secondary)' }}>{dz.toFixed(3)}</td>
                              <td style={{ padding: '0.35rem 0.5rem', fontWeight: 600, color: 'var(--secondary)' }}>{qe.toFixed(2)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>

              <div style={{ flex: '1 1 380px', display: 'flex', flexDirection: 'column', alignItems: 'center', background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-card)' }}>
                <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.4rem' }}>
                  <span>Perfil de Presiones de Viento qe(z)</span>
                  <span>[kN/m²] , [m]</span>
                </div>
                
                <svg width={svgW} height={svgH} style={{ overflow: 'visible' }}>
                  <line x1={padL} y1={padT} x2={padL} y2={svgH - padB} stroke="rgba(255,255,255,0.25)" strokeWidth={1.5} />
                  <path d={`M ${padL-4} ${padT+6} L ${padL} ${padT} L ${padL+4} ${padT+6}`} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth={1.5} />
                  <text x={padL - 16} y={padT + 4} fill="var(--text-secondary)" fontSize={10} fontWeight={600}>Z</text>

                  <line x1={padL} y1={svgH - padB} x2={svgW - padR} y2={svgH - padB} stroke="rgba(255,255,255,0.25)" strokeWidth={1.5} />
                  <path d={`M ${svgW - padR - 6} ${svgH - padB - 4} L ${svgW - padR} ${svgH - padB} L ${svgW - padR - 6} ${svgH - padB + 4}`} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth={1.5} />
                  <text x={svgW - padR} y={svgH - padB + 16} fill="var(--text-secondary)" fontSize={10} fontWeight={600}>p</text>

                  {(() => {
                    const ticks = 5;
                    const elements = [];
                    for (let i = 0; i <= ticks; i++) {
                      const z = (i / ticks) * buildingHeight;
                      const { y } = mapWindPt(0, z);
                      elements.push(
                        <g key={`ztick-${i}`}>
                          <line x1={padL - 4} y1={y} x2={padL} y2={y} stroke="rgba(255,255,255,0.2)" strokeWidth={1} />
                          <text x={padL - 12} y={y + 4} fill="var(--text-muted)" fontSize={9} textAnchor="end">{z.toFixed(1)} m</text>
                        </g>
                      );
                    }
                    return elements;
                  })()}

                  {(() => {
                    const ticks = 4;
                    const elements = [];
                    for (let i = 1; i <= ticks; i++) {
                      const p = (i / ticks) * pLimit;
                      const { x } = mapWindPt(p, 0);
                      elements.push(
                        <g key={`ptick-${i}`}>
                          <line x1={x} y1={svgH - padB} x2={x} y2={svgH - padB + 4} stroke="rgba(255,255,255,0.2)" strokeWidth={1} />
                          <text x={x} y={svgH - padB + 14} fill="var(--text-muted)" fontSize={9} textAnchor="middle">{p.toFixed(2)}</text>
                        </g>
                      );
                    }
                    return elements;
                  })()}

                  {(() => {
                    const ptsStr = curvePts.map(pt => {
                      const coord = mapWindPt(pt.p, pt.z);
                      return `${coord.x.toFixed(1)},${coord.y.toFixed(1)}`;
                    }).join(' ');
                    return (
                      <polyline points={ptsStr} fill="none" stroke="#15c2ec" strokeWidth={2.5} />
                    );
                  })()}

                  {zPoints.map((z, idx) => {
                    const { qe } = getWindParamsForZ(z);
                    const startPt = mapWindPt(qe, z);
                    const endPt = mapWindPt(0, z);
                    if (startPt.x - endPt.x > 3) {
                      return (
                        <g key={`arrow-${idx}`}>
                          <line x1={startPt.x} y1={startPt.y} x2={endPt.x} y2={endPt.y} stroke="#06b6d4" strokeWidth={1.5} />
                          <path d={`M ${endPt.x + 6} ${endPt.y - 3} L ${endPt.x} ${endPt.y} L ${endPt.x + 6} ${endPt.y + 3}`} fill="none" stroke="#06b6d4" strokeWidth={1.5} />
                          <circle cx={startPt.x} cy={startPt.y} r={2.5} fill="#15c2ec" />
                        </g>
                      );
                    }
                    return null;
                  })}

                  {(() => {
                    const { qe } = getWindParamsForZ(panelHeight);
                    const intersect = mapWindPt(qe, panelHeight);
                    return (
                      <g key="panel-highlight">
                        <line x1={padL} y1={intersect.y} x2={svgW - padR} y2={intersect.y} stroke="#f97316" strokeWidth={1.5} strokeDasharray="4 3" />
                        <circle cx={intersect.x} cy={intersect.y} r={5} fill="#f97316" stroke="#fff" strokeWidth={1} />
                        <rect x={Math.max(padL + 10, intersect.x - 60)} y={intersect.y - 22} width={140} height={18} rx={3} ry={3} fill="rgba(249, 115, 22, 0.9)" style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))' }} />
                        <text x={Math.max(padL + 16, intersect.x - 54)} y={intersect.y - 9} fill="#fff" fontSize={8.5} fontWeight={700}>
                          H_panel = {panelHeight.toFixed(2)}m : {qe.toFixed(2)} kN/m²
                        </text>
                      </g>
                    );
                  })()}
                </svg>
              </div>
            </div>
          );
        })()}

        {/* 3. PESTAÑA: DIAGRAMAS DE PIEZA */}
        {activeGraphTab.startsWith('diagram-') && (() => {
          const pieceId = activeGraphTab.replace('diagram-', '');
          const piece = framingPieces.find(p => p.id === pieceId);
          if (!piece) return <p style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Elemento no encontrado.</p>;

          const pRes = calcResult?.all_pieces_results?.[pieceId];
          const b_trib = getTributaryWidth(piece, framingPieces, activePanel.width);
          
          let secKey: keyof Sections = 'largo';
          if (piece.type === 'durmiente') secKey = 'durmiente';
          else if (piece.type === 'testero') secKey = 'testero';
          else if (piece.type === 'jamba') secKey = 'jamba';
          else if (piece.type === 'dintel') secKey = 'dintel';
          else if (piece.type === 'alfeizar') secKey = 'alfeizar';
          else if (piece.type.startsWith('montante-corto')) secKey = 'corto';
          else secKey = 'largo';
          
          const secConfig = activePanel.sections[secKey];
          const pieceWoodClass = secConfig?.material || 'C24';
          const pieceIsDouble = secConfig?.isDouble || false;

          return (
            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', minHeight: '480px' }}>
              
              <div style={{ flex: '0 0 220px', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Esquema de ubicación:</span>
                  {renderMiniVisor3D(pieceId)}
                </div>

                <div style={{ padding: '0.65rem', borderRadius: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-card)', fontSize: '0.78rem' }}>
                  <h4 style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '0.82rem', marginBottom: '0.25rem' }}>{piece.name}</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', color: 'var(--text-secondary)' }}>
                    <div>Sección: <strong style={{ color: '#fff' }}>{pieceIsDouble ? '2x ' : ''}{piece.sec_b}x{piece.sec_h} mm</strong></div>
                    <div>Longitud (L): <strong style={{ color: '#fff' }}>{piece.length.toFixed(2)} m</strong></div>
                    <div>Clase madera: <strong style={{ color: '#fff' }}>{pieceWoodClass}</strong></div>
                    <div>Ancho trib. (b<sub>trib</sub>): <strong style={{ color: 'var(--secondary)' }}>{(b_trib * 1000).toFixed(0)} mm</strong></div>
                  </div>
                </div>

                {pRes && (
                  <div 
                    style={{ 
                      padding: '0.5rem', 
                      borderRadius: '6px', 
                      textAlign: 'center', 
                      fontWeight: 700, 
                      fontSize: '0.85rem',
                      color: '#fff',
                      textShadow: '0 1px 2px rgba(0,0,0,0.5)',
                      background: pRes.overall_status === 'PASS' 
                        ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.8) 0%, rgba(5, 150, 105, 0.8) 100%)' 
                        : 'linear-gradient(135deg, rgba(244, 63, 94, 0.8) 0%, rgba(225, 29, 72, 0.8) 100%)',
                      border: pRes.overall_status === 'PASS' ? '1px solid #10b981' : '1px solid #f43f5e',
                      boxShadow: pRes.overall_status === 'PASS' ? '0 0 8px rgba(16, 185, 129, 0.15)' : '0 0 8px rgba(244, 63, 94, 0.15)'
                    }}
                  >
                    {pRes.overall_status === 'PASS' ? '✓ CUMPLE (PASS)' : '✗ NO CUMPLE (FAIL)'}
                  </div>
                )}
              </div>

              <div style={{ flex: '1 1 380px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {!pRes ? (
                  <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)', border: '1px dashed var(--border-card)', borderRadius: '8px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
                    <AlertTriangle size={32} style={{ color: 'var(--primary)', marginBottom: '0.75rem' }} />
                    <h5 style={{ color: '#fff', fontWeight: 600, fontSize: '0.9rem' }}>Sin Resultados Disponibles</h5>
                    <p style={{ fontSize: '0.8rem', maxWidth: '300px', marginTop: '0.25rem', lineHeight: '1.4' }}>
                      Ejecuta el cálculo de la estructura en la barra lateral para ver los diagramas y ratios de esta pieza.
                    </p>
                  </div>
                ) : (
                  <>
                    <div style={{ overflowX: 'auto', border: '1px solid var(--border-card)', borderRadius: '8px' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem', textAlign: 'left' }}>
                        <thead>
                          <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid var(--border-card)' }}>
                            <th style={{ padding: '0.45rem 0.6rem', color: 'var(--text-muted)' }}>Criterio de Comprobación</th>
                            <th style={{ padding: '0.45rem 0.6rem', color: 'var(--text-muted)' }}>Ratio</th>
                            <th style={{ padding: '0.45rem 0.6rem', color: 'var(--text-muted)', textAlign: 'right' }}>Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(pRes.checks).map(([key, check]: [string, any]) => {
                            let name = key;
                            if (key === 'flexion') name = 'Flexión (My,d / fmd)';
                            else if (key === 'cortante') name = 'Esfuerzo Cortante (Vd / fvd)';
                            else if (key === 'pandeo') name = 'Pandeo (Esbeltez / Estabilidad)';
                            else if (key === 'flecha_viento') name = 'Flecha Viento (w_inst_wind)';
                            else if (key === 'flecha_sobrecarga') name = 'Flecha Sobrecarga (w_inst_live)';
                            else if (key === 'flecha_combinada') name = 'Flecha Combinada (w_net_fin)';

                            return (
                              <tr key={key} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                                <td style={{ padding: '0.45rem 0.6rem', fontWeight: 500 }}>{name}</td>
                                <td style={{ padding: '0.45rem 0.6rem', color: check.ratio > 1 ? 'var(--danger)' : '#fff', fontWeight: 600 }}>
                                  {(check.ratio * 100).toFixed(1)}%
                                </td>
                                <td 
                                  style={{ 
                                    padding: '0.45rem 0.6rem', 
                                    textAlign: 'right',
                                    fontWeight: 700,
                                    color: check.status === 'PASS' ? 'var(--success)' : 'var(--danger)' 
                                  }}
                                >
                                  {check.status}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '1rem', background: '#0f172a', border: '1px solid var(--border-card)', borderRadius: '8px', overflow: 'hidden' }}>
                      {renderHorizontalDiagram('Regla de Medida', pRes.diagram_y, pRes.diagram_M, '#64748b', 'm', true, piece.name)}
                      {renderHorizontalDiagram('Deformación Horizontal (w)', pRes.diagram_y, pRes.diagram_dz, '#a855f7', 'mm')}
                      {renderHorizontalDiagram('Momento Flector (M)', pRes.diagram_y, pRes.diagram_M, '#df9c2c', 'kNm')}
                      {renderHorizontalDiagram('Esfuerzo Cortante (V)', pRes.diagram_y, pRes.diagram_V, '#15c2ec', 'kN')}
                    </div>
                  </>
                )}
              </div>

            </div>
          );
        })()}
          </div>
        </main>

        </div>
      </div>

      {contextMenu.show && contextMenu.pieceId && (
        <div 
          style={{
            position: 'fixed',
            top: contextMenu.y,
            left: contextMenu.x,
            background: '#1f2937',
            border: '1px solid #374151',
            borderRadius: '8px',
            padding: '4px',
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5), 0 4px 6px -2px rgba(0, 0, 0, 0.5)',
            zIndex: 9999,
            minWidth: '160px'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              width: '100%',
              padding: '8px 12px',
              fontSize: '0.82rem',
              color: '#fff',
              background: 'none',
              border: 'none',
              borderRadius: '6px',
              textAlign: 'left',
              cursor: 'pointer',
              transition: 'background 0.15s ease'
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = '#374151'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
            onClick={() => {
              const pieceId = contextMenu.pieceId;
              if (pieceId) {
                if (!openDiagramTabs.includes(pieceId)) {
                  setOpenDiagramTabs([...openDiagramTabs, pieceId]);
                }
                setActiveGraphTab(`diagram-${pieceId}`);
                setSelectedPieceId(pieceId);
              }
              setContextMenu(prev => ({ ...prev, show: false }));
            }}
          >
            📈 Ver Diagramas
          </button>
          <button
            type="button"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              width: '100%',
              padding: '8px 12px',
              fontSize: '0.82rem',
              color: '#9ca3af',
              background: 'none',
              border: 'none',
              borderRadius: '6px',
              textAlign: 'left',
              cursor: 'pointer',
              transition: 'background 0.15s ease'
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = '#374151'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
            onClick={() => {
              setSelectedPieceId(contextMenu.pieceId);
              setContextMenu(prev => ({ ...prev, show: false }));
            }}
          >
            🎯 Seleccionar Elemento
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
