import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";

interface RangeEntry {
  id: string;
  esferaInicio: number;
  esferaFin: number;
  cilindroInicio: number;
  cilindroFin: number;
  precioCompra: number;
  precioVenta: number;
  stock?: StockEntry[];
}

interface StockEntry {
  esfera: number;
  cantidad: number | null;
  stockMinimo: number | null;
  esferaNegativa: number;
  cantidadNegativa: number | null;
  stockMinimoNegativa: number | null;
  cilindro: number;
  cantidadCilindro: number | null;
  stockMinimoCilindro: number | null;
}

const COLORS = [
  "hsl(var(--primary) / 0.35)",
  "hsl(160 60% 45% / 0.35)",
  "hsl(30 80% 55% / 0.35)",
  "hsl(270 60% 55% / 0.35)",
  "hsl(0 70% 55% / 0.35)",
  "hsl(200 70% 50% / 0.35)",
];

const GRID_SIZE = 61;
const DESKTOP_CELL = 10;
const MOBILE_CELL = 5;

const indexToEsfera = (index: number): number => {
  return index * 0.25;
};

const formatQuarter = (value: number): string => {
  return value.toFixed(2);
};

const Tooltip = ({ children, content }: { children: React.ReactNode; content: React.ReactNode }) => {
  const [show, setShow] = useState(false);

  return (
    <div className="relative inline-block">
      <div
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
      >
        {children}
      </div>
      {show && (
        <div className="absolute z-50 bottom-full left-1/2 transform -translate-x-1/2 -translate-y-2 pointer-events-none animate-in fade-in zoom-in duration-200">
          <div className="bg-gradient-to-r from-gray-900 to-gray-800 text-white rounded-lg shadow-xl px-4 py-2 text-xs border border-gray-700">
            {content}
          </div>
          <div className="absolute top-full left-1/2 transform -translate-x-1/2 -translate-y-1">
            <div className="border-4 border-transparent border-t-gray-800"></div>
          </div>
        </div>
      )}
    </div>
  );
};

function QuadrantMatrix({
  rangos,
  previewRange,
}: {
  rangos: RangeEntry[];
  previewRange?: RangeEntry;
}) {
  const [cellSize, setCellSize] = useState(DESKTOP_CELL);
  const [isMobile, setIsMobile] = useState(false);
  
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 640;
      setIsMobile(mobile);
      setCellSize(mobile ? MOBILE_CELL : DESKTOP_CELL);
    };
    
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  
  const allRanges = previewRange ? [...rangos, previewRange] : rangos;
  const sortedRanges = [...allRanges].sort((a, b) => a.esferaInicio - b.esferaInicio);
  const textSize = isMobile ? "text-[4px]" : "text-[8px]";

  const getRangeAtPosition = (esfera: number, cilindro: number): RangeEntry | undefined => {
    for (let j = 0; j < sortedRanges.length; j++) {
      const r = sortedRanges[j];

      const inVerticalArea =
        esfera >= r.esferaInicio - 0.001 &&
        esfera <= r.esferaFin + 0.001 &&
        cilindro <= 0.001 &&
        cilindro >= r.cilindroFin - 0.001;

      const inHorizontalArea =
        esfera >= -0.001 &&
        esfera <= r.esferaInicio - 0.001 &&
        cilindro <= r.cilindroInicio + 0.001 &&
        cilindro >= r.cilindroFin - 0.001;

      if (inVerticalArea || inHorizontalArea) {
        return r;
      }
    }
    return undefined;
  };

  const getTooltipContent = (range: RangeEntry) => {
    return (
      <div className="space-y-1">
        <div className="font-medium text-primary-foreground">
          Esf/Cil: {formatQuarter(range.esferaInicio)} – {formatQuarter(range.esferaFin)}
        </div>
        <div className="flex gap-3 text-muted-foreground">
          <span>P.C: Bs.{range.precioCompra.toFixed(2)}</span>
          <span>·</span>
          <span>P.V: Bs.{range.precioVenta.toFixed(2)}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full overflow-hidden">
      <div className="text-xs font-medium text-muted-foreground mb-1 text-center">
        Matriz Esfera (X) / Cilindro (Y)
      </div>
      <div className="flex justify-center">
        <div className="inline-block" style={{ maxWidth: '100%' }}>
          <div className="flex">
            <div
              style={{ width: cellSize, height: cellSize, minWidth: cellSize }}
              className={`flex items-center justify-center ${textSize} font-semibold text-muted-foreground`}
            >
              C\E
            </div>
            {Array.from({ length: GRID_SIZE }, (_, e) => {
              const esferaValue = indexToEsfera(e);
              const showLabel = Number.isInteger(esferaValue);
              return (
                <div
                  key={e}
                  style={{ width: cellSize, height: cellSize, minWidth: cellSize }}
                  className={`flex items-center justify-center ${textSize} text-muted-foreground font-medium`}
                >
                  {showLabel ? esferaValue : ""}
                </div>
              );
            })}
          </div>
          {Array.from({ length: GRID_SIZE }, (_, i) => {
            const cilindroValue = -indexToEsfera(i);
            const showLabel = Number.isInteger(indexToEsfera(i));
            return (
              <div key={i} className="flex">
                <div
                  style={{ width: cellSize, height: cellSize, minWidth: cellSize }}
                  className={`flex items-center justify-center ${textSize} text-muted-foreground font-medium`}
                >
                  {showLabel ? (cilindroValue === 0 ? "0" : cilindroValue) : ""}
                </div>
                {Array.from({ length: GRID_SIZE }, (_, e) => {
                  const esfera = indexToEsfera(e);
                  const cilindro = cilindroValue;

                  let color = undefined;
                  let isPreview = false;
                  const range = getRangeAtPosition(esfera, cilindro);

                  if (range) {
                    const index = sortedRanges.findIndex(r => r.id === range.id);
                    if (previewRange && range.id === "preview") {
                      color = COLORS[index % COLORS.length]?.replace("0.35", "0.6");
                      isPreview = true;
                    } else {
                      color = COLORS[index % COLORS.length];
                    }
                  }

                  const cell = (
                    <div
                      style={{
                        width: cellSize,
                        height: cellSize,
                        minWidth: cellSize,
                        backgroundColor: color,
                      }}
                      className={`border border-border/40 transition-all duration-150 ${isPreview ? "ring-2 ring-primary ring-offset-1" : ''} ${range ? 'cursor-help hover:scale-105 hover:shadow-lg hover:z-10 hover:ring-1 hover:ring-primary/50' : ''}`}
                    />
                  );

                  if (range) {
                    return (
                      <Tooltip key={e} content={getTooltipContent(range)}>
                        {cell}
                      </Tooltip>
                    );
                  }

                  return (
                    <div
                      key={e}
                      style={{
                        width: cellSize,
                        height: cellSize,
                        minWidth: cellSize,
                        backgroundColor: color,
                      }}
                      className={`border border-border/40 transition-colors ${isPreview ? "ring-2 ring-primary ring-offset-1" : ""}`}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default QuadrantMatrix;