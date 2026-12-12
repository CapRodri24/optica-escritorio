import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";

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

interface OrganicoStockPorTiendaProps {
  rangeId: string;
  tiendaId: string;
  stock: StockEntry[];
  onStockChange: (rangeId: string, stock: StockEntry[], tiendaId: string) => void;
  showToast: (message: string, type: "success" | "error" | "cancel") => void;
}

const formatQuarter = (value: number): string => {
  return value.toFixed(2);
};

const QuantityInput = ({ 
  value,
  onChange,
  placeholder = "—",
  disabled = false
}: { 
  value: number | null;
  onChange: (value: number | null) => void;
  placeholder?: string;
  disabled?: boolean;
}) => {
  const [localValue, setLocalValue] = useState(value?.toString() || "");

  useEffect(() => {
    setLocalValue(value?.toString() || "");
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    
    const rawValue = e.target.value;
    
    if (/^\d*$/.test(rawValue) || rawValue === "") {
      setLocalValue(rawValue);
    }
  };

  const handleBlur = () => {
    if (disabled) return;
    
    if (localValue === "") {
      onChange(null);
    } else {
      const num = Number(localValue);
      if (!isNaN(num) && num >= 0) {
        onChange(num);
        setLocalValue(num.toString());
      } else {
        onChange(null);
        setLocalValue("");
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    
    if (e.key === 'Enter') {
      e.preventDefault();
      handleBlur();
    }
    if (e.key === 'Escape') {
      setLocalValue(value?.toString() || "");
      e.currentTarget.blur();
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLInputElement>) => {
    e.currentTarget.blur();
  };

  return (
    <Input
      type="text"
      inputMode="numeric"
      pattern="\d*"
      value={localValue}
      onChange={handleChange}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      onWheel={handleWheel}
      placeholder={placeholder}
      disabled={disabled}
      className={`h-7 w-16 text-xs [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
        value === null && !disabled ? 'bg-muted/30 text-muted-foreground' : ''
      } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    />
  );
};

const OrganicoStockPorTienda = ({ 
  rangeId,
  tiendaId,
  stock: stockProp,
  onStockChange,
  showToast 
}: OrganicoStockPorTiendaProps) => {
  const [stockEntries, setStockEntries] = useState<StockEntry[]>(() => {
    if (stockProp && stockProp.length > 0) {
      return stockProp;
    }
    return [];
  });

  useEffect(() => {
    if (stockProp && stockProp.length > 0) {
      setStockEntries(stockProp);
    }
  }, [stockProp]);

  const handleCantidadChange = (
    index: number, 
    field: 'cantidad' | 'cantidadNegativa' | 'cantidadCilindro', 
    value: number | null
  ) => {
    const newEntries = [...stockEntries];
    newEntries[index][field] = value;
    
    if (value === null) {
      if (field === 'cantidad') {
        newEntries[index].stockMinimo = null;
      } else if (field === 'cantidadNegativa') {
        newEntries[index].stockMinimoNegativa = null;
      } else if (field === 'cantidadCilindro') {
        newEntries[index].stockMinimoCilindro = null;
      }
    }
    
    setStockEntries(newEntries);
    onStockChange(rangeId, newEntries, tiendaId);
  };

  const handleStockMinimoChange = (
    index: number,
    field: 'stockMinimo' | 'stockMinimoNegativa' | 'stockMinimoCilindro',
    value: number | null,
    cantidadField: 'cantidad' | 'cantidadNegativa' | 'cantidadCilindro'
  ) => {
    if (stockEntries[index][cantidadField] === null) {
      return;
    }
    
    const newEntries = [...stockEntries];
    newEntries[index][field] = value;
    setStockEntries(newEntries);
    onStockChange(rangeId, newEntries, tiendaId);
  };

  const hasAnyStockDefined = stockEntries.some(entry => 
    entry.cantidad !== null || entry.cantidadNegativa !== null || entry.cantidadCilindro !== null
  );

  const hasPositiveStock = stockEntries.some(entry => 
    (entry.cantidad !== null && entry.cantidad > 0) ||
    (entry.cantidadNegativa !== null && entry.cantidadNegativa > 0) ||
    (entry.cantidadCilindro !== null && entry.cantidadCilindro > 0)
  );

  const totalStock = stockEntries.reduce((sum, entry) => {
    const cant = entry.cantidad || 0;
    const cantNeg = entry.cantidadNegativa || 0;
    const cantCil = entry.cantidadCilindro || 0;
    return sum + cant + cantNeg + cantCil;
  }, 0);

  if (stockEntries.length === 0) {
    return <div className="text-xs text-muted-foreground p-2 text-center">Sin stock definido</div>;
  }

  return (
    <div className="space-y-1">
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-muted/50">
              <th className="p-1.5 border text-left" colSpan={3}>Esfera (+)</th>
              <th className="p-1.5 border text-left" colSpan={3}>Esfera (-)</th>
              <th className="p-1.5 border text-left" colSpan={3}>Cilindro</th>
            </tr>
            <tr className="bg-muted/30">
              <th className="p-1.5 border text-left">Valor</th>
              <th className="p-1.5 border text-left">Cant.</th>
              <th className="p-1.5 border text-left">Min.</th>
              <th className="p-1.5 border text-left">Valor</th>
              <th className="p-1.5 border text-left">Cant.</th>
              <th className="p-1.5 border text-left">Min.</th>
              <th className="p-1.5 border text-left">Valor</th>
              <th className="p-1.5 border text-left">Cant.</th>
              <th className="p-1.5 border text-left">Min.</th>
            </tr>
          </thead>
          <tbody>
            {stockEntries.map((entry, index) => (
              <tr key={index} className="hover:bg-muted/30">
                <td className="p-1.5 border font-mono">{formatQuarter(entry.esfera)}</td>
                <td className="p-1.5 border">
                  <QuantityInput
                    value={entry.cantidad}
                    onChange={(value) => handleCantidadChange(index, 'cantidad', value)}
                  />
                </td>
                <td className="p-1.5 border">
                  <QuantityInput
                    value={entry.stockMinimo}
                    onChange={(value) => handleStockMinimoChange(index, 'stockMinimo', value, 'cantidad')}
                    disabled={entry.cantidad === null}
                  />
                </td>
                
                <td className="p-1.5 border font-mono">{formatQuarter(entry.esferaNegativa)}</td>
                <td className="p-1.5 border">
                  <QuantityInput
                    value={entry.cantidadNegativa}
                    onChange={(value) => handleCantidadChange(index, 'cantidadNegativa', value)}
                  />
                </td>
                <td className="p-1.5 border">
                  <QuantityInput
                    value={entry.stockMinimoNegativa}
                    onChange={(value) => handleStockMinimoChange(index, 'stockMinimoNegativa', value, 'cantidadNegativa')}
                    disabled={entry.cantidadNegativa === null}
                  />
                </td>
                
                <td className="p-1.5 border font-mono">{formatQuarter(entry.cilindro)}</td>
                <td className="p-1.5 border">
                  <QuantityInput
                    value={entry.cantidadCilindro}
                    onChange={(value) => handleCantidadChange(index, 'cantidadCilindro', value)}
                  />
                </td>
                <td className="p-1.5 border">
                  <QuantityInput
                    value={entry.stockMinimoCilindro}
                    onChange={(value) => handleStockMinimoChange(index, 'stockMinimoCilindro', value, 'cantidadCilindro')}
                    disabled={entry.cantidadCilindro === null}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalStock > 0 && (
        <div className="text-[10px] text-muted-foreground text-right">
          Total: {totalStock} unidades
        </div>
      )}
      <div className="text-[10px] text-muted-foreground">
        <span className="inline-flex items-center gap-1 mr-3">
          <span className="w-3 h-3 bg-muted/30 border rounded"></span> = Sin stock (vacío)
        </span>
        <span className="inline-flex items-center gap-1 mr-3">
          <span className="w-3 h-3 bg-background border rounded flex items-center justify-center text-[8px]">0</span> = Stock en 0
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-3 h-3 bg-background border rounded flex items-center justify-center text-[8px]">Min</span> = Stock mínimo (solo si hay cantidad)
        </span>
      </div>
    </div>
  );
};

export default OrganicoStockPorTienda;