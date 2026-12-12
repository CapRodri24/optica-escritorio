// PdfPagosPendientes.tsx
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from 'date-fns';

// Interfaz de la entrega (para el PDF)
interface EntregaParaPDF {
  id: string;
  clientName: string;
  clientPhone: string;
  sistemaLente: string;
  materialName: string;
  frameName: string;
  total: number;
  montoPagado: number;
  estadoPago: string;
  fechaVenta: string;
  fechaEntregaEstimada: string;
  vendedor: string;
  registradoPor: string;
  ventaId?: string;
  descuento?: number;
  subtotal?: number;
  pagos: Array<{
    monto: number;
    metodo: string;
    fecha: string;
    registradoPor: string;
    detalleMixto?: { qr: number; efectivo: number };
  }>;
  tiendaId: string;
  tiendaNombre: string;
  accesorios?: {
    franela: string;
    estuche: string;
  };
  lentes?: Array<{
    tipo: string;
    materialNombre: string;
    frameNombre: string;
    frameCodigo: string;
    franela: string;
    estuche: string;
    precioTotal: number;
  }>;
  productos?: Array<{
    nombre: string;
    precio: number;
    cantidad: number;
  }>;
}

export class PdfPagosPendientes {
  static descargar(entrega: EntregaParaPDF) {
    // Configuración para papel térmico de 80mm
    const doc = new jsPDF({
      unit: "mm",
      format: [80, 297]
    });

    const pageWidth = 80;
    const margin = 5;
    let yPos = 5;

    // Formatear fecha
    const fechaFormateada = entrega.fechaVenta ? format(new Date(entrega.fechaVenta), 'yyyy-MM-dd') : 'No especificada';

    // ========== ENCABEZADO ==========
    // Título: Código de Venta
    doc.setFontSize(16);
    doc.setTextColor("#000000");
    doc.setFont("helvetica", "bold");
    const titulo = entrega.ventaId || 'VENTA';
    doc.text(titulo, pageWidth / 2, yPos + 10, { align: "center" });
    yPos += 14;

    doc.setDrawColor("#000000");
    doc.setLineWidth(0.3);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    // ========== INFORMACIÓN DEL PEDIDO ==========
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor("#000000");

    // Tienda (sin COD VENTA porque ya es el título)
    const tiendaText = `TIENDA: ${entrega.tiendaNombre || 'No especificada'}`;
    doc.text(tiendaText, margin, yPos);
    yPos += 5;

    // Línea separadora
    doc.setDrawColor("#000000");
    doc.setLineWidth(0.3);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    // Nombre
    doc.setFont("helvetica", "normal");
    const nombreText = `NOMBRE: ${entrega.clientName}`;
    doc.text(nombreText, margin, yPos);
    yPos += 5;

    // Fecha (debajo de nombre)
    const fechaText = `FECHA: ${fechaFormateada}`;
    doc.text(fechaText, margin, yPos);
    yPos += 5;

    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    // ========== RESUMEN FINANCIERO ==========
    const saldo = entrega.total - entrega.montoPagado;
    const descuento = entrega.descuento || 0;
    const subtotal = entrega.subtotal || entrega.total + descuento;
    const estaCancelado = saldo === 0;

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor("#000000");

    // Solo mostrar subtotal si hay descuento
    if (descuento > 0) {
      doc.text(`SUB TOTAL: Bs ${subtotal.toFixed(2)}`, margin, yPos);
      yPos += 4;
      doc.text(`DESCUENTO: Bs ${descuento.toFixed(2)}`, margin, yPos);
      yPos += 4;
    }

    doc.setFont("helvetica", "bold");
    doc.text(`TOTAL: Bs ${entrega.total.toFixed(2)}`, margin, yPos);
    yPos += 4;
    doc.setFont("helvetica", "normal");

    doc.text(`PAGADO: Bs ${entrega.montoPagado.toFixed(2)}`, margin, yPos);
    yPos += 4;

    doc.setFont("helvetica", "bold");
    doc.setTextColor("#000000");
    doc.text(`SALDO: Bs ${saldo.toFixed(2)}`, margin, yPos);
    yPos += 4;
    doc.setTextColor("#000000");
    doc.setFont("helvetica", "normal");

    // ========== SELLO DE CANCELADO (a la derecha) ==========
    if (estaCancelado) {
      // Posicionar el sello a la derecha, al mismo nivel que el saldo
      const selloX = pageWidth - margin - 35;
      const selloY = yPos - 10;
      
      doc.setDrawColor("#000000");
      doc.setLineWidth(0.8);
      doc.rect(selloX, selloY, 30, 8);
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor("#000000");
      doc.text("CANCELADO", selloX + 15, selloY + 6, { align: "center" });
      
      // No aumentar yPos, el sello queda flotando a la derecha
    }

    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    // ========== REGISTRADO POR ==========
    doc.setFontSize(8);
    doc.setTextColor("#000000");
    doc.setFont("helvetica", "normal");
    doc.text(`Registrado por: ${entrega.registradoPor || 'No registrado'}`, margin, yPos);
    yPos += 8;

    // ========== PIE DE PÁGINA ==========
    doc.setFontSize(6);
    doc.setTextColor("#000000");
    doc.setFont("helvetica", "italic");
    
    // Texto de advertencia sobre los 30 días
    const textoAdvertencia = "Conserve esta copia por 30 días para ajustes o mantenimiento.";
    const textoAdvertencia2 = "De lo contrario, no se aceptarán reclamos.";
    
    doc.text(textoAdvertencia, pageWidth / 2, yPos + 3, { align: "center" });
    doc.text(textoAdvertencia2, pageWidth / 2, yPos + 8, { align: "center" });

    // ========== GUARDAR PDF ==========
    doc.save(`Historial_Pagos_${entrega.id}_${entrega.clientName.replace(/\s/g, "_")}.pdf`);
  }
}