// PdfEntregasPendientes.tsx
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from 'date-fns';

// Tipo de lente
type SistemaLente = "Lejos" | "Cerca" | "Bifocal" | "Multifocal" | "Monofocal" | "Progresivo";

// Interfaz de la entrega (extendida)
interface EntregaConMedidas {
  id: string;
  clientName: string;
  clientPhone: string;
  sistemaLente: SistemaLente;
  materialName: string;
  frameName: string;
  vendedor: string;
  registradoPor: string;
  fechaVenta: string;
  fechaEntregaEstimada: string;
  tiendaId?: string;
  tiendaNombre?: string;
  estadoEntrega: string;
  ventaId?: string;
  medidas?: {
    lejosDerecho?: { esfera: string; cilindro: string; eje: string; av: string };
    lejosIzquierdo?: { esfera: string; cilindro: string; eje: string; av: string };
    cercaDerecho?: { esfera: string; cilindro: string; eje: string; av: string };
    cercaIzquierdo?: { esfera: string; cilindro: string; eje: string; av: string };
    dip?: string;
    add?: string;
  };
  accesorios?: {
    franela: string;
    estuche: string;
  };
  // Campos para múltiples lentes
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

export class PdfEntregasPendientes {
  static descargar(entrega: EntregaConMedidas) {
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
    doc.setFontSize(16);
    doc.setTextColor("#000000");
    doc.setFont("helvetica", "bold");
    doc.text("LABORATORIO", pageWidth / 2, yPos + 10, { align: "center" });
    yPos += 14;

    doc.setDrawColor("#000000");
    doc.setLineWidth(0.3);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    // ========== INFORMACIÓN DEL PEDIDO - TIENDA Y COD VENTA (uno debajo del otro) ==========
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor("#000000");

    // Tienda
    const tiendaText = `TIENDA: ${entrega.tiendaNombre || 'No especificada'}`;
    doc.text(tiendaText, margin, yPos);
    yPos += 5;

    // Cod Venta
    const codVentaText = `COD VENTA: ${entrega.ventaId || 'N/A'}`;
    doc.text(codVentaText, margin, yPos);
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

    // ========== MEDIDAS OFTÁLMICAS ==========
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("MEDIDAS", pageWidth / 2, yPos, { align: "center" });
    yPos += 5;

    if (entrega.medidas) {
      const medidas = entrega.medidas;

      // LEJOS - con formato de tabla
      if (medidas.lejosDerecho || medidas.lejosIzquierdo) {
        doc.setFontSize(8);
        doc.setTextColor("#000000");
        doc.setFont("helvetica", "bold");
        doc.text("LEJOS", margin, yPos);
        yPos += 4;
        doc.setTextColor("#000000");
        doc.setFont("helvetica", "normal");

        // Encabezados de tabla
        doc.setFontSize(7);
        doc.setFont("helvetica", "bold");
        doc.text("OJO", margin, yPos);
        doc.text("ESFERA", margin + 18, yPos);
        doc.text("CIL.", margin + 36, yPos);
        doc.text("EJE", margin + 52, yPos);
        yPos += 3;
        doc.setFont("helvetica", "normal");

        // Derecho
        if (medidas.lejosDerecho) {
          const od = medidas.lejosDerecho;
          doc.text("OD", margin, yPos);
          doc.text(od.esfera || '—', margin + 18, yPos);
          doc.text(od.cilindro || '—', margin + 36, yPos);
          doc.text(od.eje || '—', margin + 52, yPos);
          yPos += 3.5;
        }

        // Izquierdo
        if (medidas.lejosIzquierdo) {
          const oi = medidas.lejosIzquierdo;
          doc.text("OI", margin, yPos);
          doc.text(oi.esfera || '—', margin + 18, yPos);
          doc.text(oi.cilindro || '—', margin + 36, yPos);
          doc.text(oi.eje || '—', margin + 52, yPos);
          yPos += 3.5;
        }
        yPos += 2;
      }

      // CERCA - con formato de tabla
      if (medidas.cercaDerecho || medidas.cercaIzquierdo) {
        doc.setFontSize(8);
        doc.setTextColor("#000000");
        doc.setFont("helvetica", "bold");
        doc.text("CERCA", margin, yPos);
        yPos += 4;
        doc.setTextColor("#000000");
        doc.setFont("helvetica", "normal");

        // Encabezados de tabla
        doc.setFontSize(7);
        doc.setFont("helvetica", "bold");
        doc.text("OJO", margin, yPos);
        doc.text("ESFERA", margin + 18, yPos);
        doc.text("CIL.", margin + 36, yPos);
        doc.text("EJE", margin + 52, yPos);
        yPos += 3;
        doc.setFont("helvetica", "normal");

        // Derecho
        if (medidas.cercaDerecho) {
          const od = medidas.cercaDerecho;
          doc.text("OD", margin, yPos);
          doc.text(od.esfera || '—', margin + 18, yPos);
          doc.text(od.cilindro || '—', margin + 36, yPos);
          doc.text(od.eje || '—', margin + 52, yPos);
          yPos += 3.5;
        }

        // Izquierdo
        if (medidas.cercaIzquierdo) {
          const oi = medidas.cercaIzquierdo;
          doc.text("OI", margin, yPos);
          doc.text(oi.esfera || '—', margin + 18, yPos);
          doc.text(oi.cilindro || '—', margin + 36, yPos);
          doc.text(oi.eje || '—', margin + 52, yPos);
          yPos += 3.5;
        }
        yPos += 2;
      }

      // DIP y ADD (en una línea)
      const dipAddItems: string[] = [];
      if (medidas.dip) dipAddItems.push(`DIP: ${medidas.dip}mm`);
      if (medidas.add) dipAddItems.push(`ADD: ${medidas.add}`);
      if (dipAddItems.length > 0) {
        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");
        doc.text(dipAddItems.join(' | '), margin, yPos);
        yPos += 4;
      }
    }

    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    // ========== LENTES ==========
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor("#000000");

    const lentes = entrega.lentes || [];
    if (lentes.length > 0) {
      lentes.forEach((lente, index) => {
        // Título del lente
        doc.setFont("helvetica", "bold");
        doc.text(`LENTE ${index + 1} (${lente.tipo})`, margin, yPos);
        yPos += 4;
        
        doc.setFont("helvetica", "normal");
        
        // Material
        if (lente.materialNombre && lente.materialNombre !== 'Sin material') {
          doc.text(`ORGANICO: ${lente.materialNombre}`, margin + 2, yPos);
          yPos += 4;
        }
        
        // Montura
        if (lente.frameNombre) {
          const frameText = lente.frameCodigo 
            ? `MONTURA: ${lente.frameCodigo} - ${lente.frameNombre}`
            : `MONTURA: ${lente.frameNombre}`;
          doc.text(frameText, margin + 2, yPos);
          yPos += 4;
        }
        
        // Franela
        if (lente.franela) {
          doc.text(`FRANELA: ${lente.franela}`, margin + 2, yPos);
          yPos += 4;
        }
        
        // Estuche
        if (lente.estuche) {
          doc.text(`ESTUCHE: ${lente.estuche}`, margin + 2, yPos);
          yPos += 4;
        }
        
        // Precio
        if (lente.precioTotal > 0) {
          doc.setFont("helvetica", "bold");
          doc.text(`TOTAL LENTE: Bs ${lente.precioTotal.toFixed(2)}`, margin + 2, yPos);
          yPos += 4;
          doc.setFont("helvetica", "normal");
        }
        
        // Separador entre lentes
        if (index < lentes.length - 1) {
          doc.setDrawColor("#000000");
          doc.setLineWidth(0.1);
          doc.line(margin + 2, yPos - 2, pageWidth - margin - 2, yPos - 2);
        }
      });
    } else {
      // Fallback para compatibilidad con datos antiguos
      doc.setFont("helvetica", "normal");
      doc.text(`TIPO DE LENTE: ${entrega.sistemaLente || 'No especificado'}`, margin, yPos);
      yPos += 4;
      doc.text(`ORGANICO: ${entrega.materialName || 'No especificado'}`, margin, yPos);
      yPos += 4;
      doc.text(`MONTURA: ${entrega.frameName || 'No especificada'}`, margin, yPos);
      yPos += 4;

      if (entrega.accesorios) {
        const acc = entrega.accesorios;
        if (acc.franela && acc.franela.trim() !== "") {
          doc.text(`FRANELA: ${acc.franela}`, margin, yPos);
          yPos += 4;
        }
        if (acc.estuche && acc.estuche.trim() !== "") {
          doc.text(`ESTUCHE: ${acc.estuche}`, margin, yPos);
          yPos += 4;
        }
      }
    }

    // ========== PRODUCTOS ADICIONALES ==========
    const productos = entrega.productos || [];
    if (productos.length > 0) {
      doc.setFont("helvetica", "bold");
      doc.text("PRODUCTOS ADICIONALES", margin, yPos);
      yPos += 4;
      doc.setFont("helvetica", "normal");
      
      productos.forEach((producto) => {
        const cantidad = producto.cantidad || 1;
        const totalProducto = producto.precio * cantidad;
        const text = cantidad > 1 
          ? `${producto.nombre} x${cantidad}`
          : producto.nombre;
        doc.text(text, margin + 2, yPos);
        doc.text(`Bs ${totalProducto.toFixed(2)}`, pageWidth - margin - doc.getTextWidth(`Bs ${totalProducto.toFixed(2)}`), yPos);
        yPos += 4;
      });
    }

    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    // ========== REGISTRADO POR ==========
    doc.setFontSize(8);
    doc.setTextColor("#000000");
    doc.text(`Registrado por: ${entrega.registradoPor || 'No registrado'}`, margin, yPos);
    yPos += 8;

    // ========== PIE DE PÁGINA ==========
    doc.setFontSize(6);
    doc.setTextColor("#000000");
    doc.setFont("helvetica", "italic");
    doc.text(
      "Verifique que los productos estén en buen estado",
      pageWidth / 2,
      yPos + 5,
      { align: "center" }
    );

    // ========== GUARDAR PDF ==========
    doc.save(`Entrega_${entrega.id}_${entrega.clientName.replace(/\s/g, "_")}.pdf`);
  }
}

// Exportar función para múltiples entregas
export const descargarPDFMultiples = (entregas: EntregaConMedidas[]) => {
  const doc = new jsPDF({
    unit: "mm",
    format: [80, 297]
  });
  // Implementación para múltiples entregas si es necesario
};