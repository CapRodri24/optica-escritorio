import { jsPDF, GState } from "jspdf";
import { format, isValid, parseISO } from 'date-fns';

interface LenteItem {
  tipo: string;
  materialNombre: string;
  frameNombre: string;
  frameCodigo: string;
  franela: string;
  estuche: string;
  precioTotal: number;
}

interface ProductoItem {
  nombre: string;
  precio: number;
  cantidad: number;
}

interface VentaData {
  codigoVenta: string;
  clientName: string;
  clientPhone?: string;
  fechaVenta: string;
  sistemaLente: string;
  materialName: string;
  frameName: string;
  accesorios?: {
    franela: string;
    estuche: string;
  };
  total: number;
  montoPagado: number;
  subtotal?: number;
  descuento?: number;
  tiendaNombre?: string;
  tiendaCelular?: string;
  registradoPor?: string;
  medidas?: {
    lejosDerecho?: { esfera: string; cilindro: string; eje: string; av: string };
    lejosIzquierdo?: { esfera: string; cilindro: string; eje: string; av: string };
    cercaDerecho?: { esfera: string; cilindro: string; eje: string; av: string };
    cercaIzquierdo?: { esfera: string; cilindro: string; eje: string; av: string };
    dip?: string;
    add?: string;
  };
  lentes?: LenteItem[];
  productos?: ProductoItem[];
  tiendaLogo?: string | null;
}

// ============================================
// HELPER: VALIDAR SI EL ADD ES VÁLIDO (> 0)
// ============================================
// Acepta formatos como "+2.00", "2", "2.5", "2,5", etc.
// Retorna false si el valor es vacío, solo signo, no numérico o <= 0.
const isAddPositive = (add: string | null | undefined): boolean => {
  if (!add) return false;
  const cleaned = add.toString().trim().replace(",", ".");
  if (!cleaned || cleaned === "+" || cleaned === "-" || cleaned === ".") return false;
  const num = parseFloat(cleaned);
  return !isNaN(num) && num > 0;
};

export class PrintSalesHistory {
  private static colaImpresion: jsPDF[] = [];
  private static imprimiendo = false;
  private static logoPorDefectoBase64: string | null = null;

  // ========== FUNCIÓN SEGURA PARA FORMATEAR FECHA ==========
  private static formatearFechaSeguro(fecha: string | undefined | null): string {
    if (!fecha) return 'No especificada';
    try {
      const date = new Date(fecha);
      if (isValid(date)) {
        return format(date, 'yyyy-MM-dd');
      }
      const parsed = parseISO(fecha);
      if (isValid(parsed)) {
        return format(parsed, 'yyyy-MM-dd');
      }
      return 'No especificada';
    } catch {
      return 'No especificada';
    }
  }

  // ========== CARGAR LOGO POR DEFECTO ==========
  private static async cargarLogoPorDefecto(): Promise<string | null> {
    if (this.logoPorDefectoBase64) return this.logoPorDefectoBase64;
    
    try {
      const response = await fetch('/images/optilogo.png');
      const blob = await response.blob();
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          this.logoPorDefectoBase64 = reader.result as string;
          resolve(this.logoPorDefectoBase64);
        };
        reader.readAsDataURL(blob);
      });
    } catch (error) {
      console.error('Error cargando logo por defecto:', error);
      return null;
    }
  }

  // ========== OBTENER LOGO A USAR (tienda o por defecto) ==========
  private static async obtenerLogoParaImpresion(logoTienda?: string | null): Promise<string | null> {
    if (logoTienda) {
      if (logoTienda.startsWith('data:image')) {
        return logoTienda;
      }
      return `data:image/png;base64,${logoTienda}`;
    }
    return await this.cargarLogoPorDefecto();
  }

  // ========== AGREGAR LOGO COMO FONDO EN EL ÁREA DEL CLIENTE ==========
  private static async agregarLogoFondo(doc: jsPDF, yPos: number, logoData?: string | null): Promise<void> {
    const logoBase64 = await this.obtenerLogoParaImpresion(logoData);
    if (!logoBase64) return;

    try {
      const pageWidth = doc.internal.pageSize.getWidth();
      
      const logoWidth = 55;
      const logoHeight = 28;
      
      const x = (pageWidth - logoWidth) / 2;
      const y = yPos - 8;
      
      doc.saveGraphicsState();
      doc.setGState(new GState({ opacity: 0.15 }));
      doc.addImage(logoBase64, 'PNG', x, y, logoWidth, logoHeight);
      doc.restoreGraphicsState();
    } catch (error) {
      console.error('Error agregando logo como fondo:', error);
    }
  }

  // ========== GENERAR DETALLE DE LO QUE EL CLIENTE LLEVA (SIN PRECIOS, SIN TÍTULO) ==========
  private static generarDetalleProductos(
    doc: jsPDF,
    venta: VentaData,
    margin: number,
    pageWidth: number,
    yPosInicial: number
  ): number {
    let yPos = yPosInicial;
    const tieneLentes = venta.lentes && venta.lentes.length > 0 && 
      venta.lentes.some(l => l.materialNombre && l.materialNombre !== 'Sin material');

    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor("#000000");

    // Detalle de lentes
    if (tieneLentes && venta.lentes) {
      venta.lentes.forEach((lente, index) => {
        // Tipo de lente (ej: LENTE LEJOS)
        const tipoTexto = lente.tipo ? `LENTE ${lente.tipo.toUpperCase()}` : `LENTE ${index + 1}`;
        doc.setFont("helvetica", "bold");
        doc.text(tipoTexto, margin, yPos);
        yPos += 4;

        doc.setFont("helvetica", "normal");

        // Material (ej: BLUE BLOCK, ORGANICO, etc.)
        if (lente.materialNombre && lente.materialNombre !== 'Sin material') {
          doc.text(`  • ${lente.materialNombre}`, margin + 2, yPos);
          yPos += 4;
        }

        // Montura (ej: MONTURA CLASICA)
        if (lente.frameNombre) {
          const frameText = lente.frameCodigo 
            ? `  • Montura: ${lente.frameCodigo} - ${lente.frameNombre}`
            : `  • Montura: ${lente.frameNombre}`;
          doc.text(frameText, margin + 2, yPos);
          yPos += 4;
        }

        // Franela
        if (lente.franela) {
          doc.text(`  • Franela: ${lente.franela}`, margin + 2, yPos);
          yPos += 4;
        }

        // Estuche
        if (lente.estuche) {
          doc.text(`  • Estuche: ${lente.estuche}`, margin + 2, yPos);
          yPos += 4;
        }

        // Separador entre lentes
        if (index < venta.lentes!.length - 1) {
          doc.setDrawColor("#000000");
          doc.setLineWidth(0.1);
          doc.line(margin + 2, yPos - 2, pageWidth - margin - 2, yPos - 2);
          yPos += 2;
        }
      });
    }

    // Detalle de productos adicionales
    if (venta.productos && venta.productos.length > 0) {
      if (tieneLentes) {
        doc.setDrawColor("#000000");
        doc.setLineWidth(0.1);
        doc.line(margin + 2, yPos - 2, pageWidth - margin - 2, yPos - 2);
        yPos += 2;
      }

      venta.productos.forEach((producto) => {
        const cantidad = producto.cantidad || 1;
        const text = cantidad > 1 
          ? `  • ${producto.nombre} x${cantidad}`
          : `  • ${producto.nombre}`;
        doc.text(text, margin + 2, yPos);
        yPos += 4;
      });
    }

    // Si no hay nada
    if (!tieneLentes && (!venta.productos || venta.productos.length === 0)) {
      doc.setFont("helvetica", "normal");
      doc.text("  • No hay productos registrados", margin + 2, yPos);
      yPos += 4;
    }

    doc.setDrawColor("#000000");
    doc.setLineWidth(0.3);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    return yPos;
  }

  // ========== GENERAR PDF DE ENTREGA (LABORATORIO) ==========
  private static async generarPDFEntrega(venta: VentaData): Promise<jsPDF> {
    const doc = new jsPDF({
      unit: "mm",
      format: [80, 297]
    });

    const pageWidth = 80;
    const margin = 5;
    let yPos = 5;

    const fechaFormateada = this.formatearFechaSeguro(venta.fechaVenta);

    const tieneLentes = venta.lentes && venta.lentes.length > 0 && 
      venta.lentes.some(l => l.materialNombre && l.materialNombre !== 'Sin material');

    if (tieneLentes) {
      doc.setFontSize(16);
      doc.setTextColor("#000000");
      doc.setFont("helvetica", "bold");
      doc.text("LABORATORIO", pageWidth / 2, yPos + 10, { align: "center" });
      yPos += 14;

      doc.setDrawColor("#000000");
      doc.setLineWidth(0.3);
      doc.line(margin, yPos, pageWidth - margin, yPos);
      yPos += 4;
    }

    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor("#000000");

    const tiendaText = `TIENDA: ${venta.tiendaNombre || 'No especificada'}${venta.tiendaCelular ? `  numero: ${venta.tiendaCelular}` : ''}`;
    const tiendaLineas = doc.splitTextToSize(tiendaText, pageWidth - margin * 2);
    doc.text(tiendaLineas, margin, yPos);
    yPos += 5 * tiendaLineas.length;

    const codVentaText = `COD VENTA: ${venta.codigoVenta || 'N/A'}`;
    doc.text(codVentaText, margin, yPos);
    yPos += 5;

    doc.setDrawColor("#000000");
    doc.setLineWidth(0.3);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    doc.setFont("helvetica", "normal");
    const nombreText = `NOMBRE: ${venta.clientName}`;
    doc.text(nombreText, margin, yPos);
    yPos += 5;
    if (venta.clientPhone) {
      doc.text(`Celular: ${venta.clientPhone}`, margin, yPos);
      yPos += 5;
    }

    const fechaText = `FECHA: ${fechaFormateada}`;
    doc.text(fechaText, margin, yPos);
    yPos += 5;

    const yPosLogo = yPos;

    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    await this.agregarLogoFondo(doc, yPosLogo, venta.tiendaLogo);

    if (tieneLentes && venta.medidas) {
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("MEDIDAS", pageWidth / 2, yPos, { align: "center" });
      yPos += 5;

      const medidas = venta.medidas;

      if (medidas.lejosDerecho || medidas.lejosIzquierdo) {
        doc.setFontSize(8);
        doc.setTextColor("#000000");
        doc.setFont("helvetica", "bold");
        doc.text("LEJOS", margin, yPos);
        yPos += 4;
        doc.setTextColor("#000000");
        doc.setFont("helvetica", "normal");

        doc.setFontSize(7);
        doc.setFont("helvetica", "bold");
        doc.text("OJO", margin, yPos);
        doc.text("ESFERA", margin + 18, yPos);
        doc.text("CIL.", margin + 36, yPos);
        doc.text("EJE", margin + 52, yPos);
        yPos += 3;
        doc.setFont("helvetica", "normal");

        if (medidas.lejosDerecho) {
          const od = medidas.lejosDerecho;
          doc.text("OD", margin, yPos);
          doc.text(od.esfera || '—', margin + 18, yPos);
          doc.text(od.cilindro || '—', margin + 36, yPos);
          doc.text(od.eje || '—', margin + 52, yPos);
          yPos += 3.5;
        }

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

      // ============================================
      // CAMBIO 1: La sección CERCA solo se muestra
      // si el ADD es > 0 (no basta con que existan
      // medidas de cerca guardadas).
      // ============================================
      const tieneAddPositivo = isAddPositive(medidas.add);

      if (tieneAddPositivo && (medidas.cercaDerecho || medidas.cercaIzquierdo)) {
        doc.setFontSize(8);
        doc.setTextColor("#000000");
        doc.setFont("helvetica", "bold");
        doc.text("CERCA", margin, yPos);
        yPos += 4;
        doc.setTextColor("#000000");
        doc.setFont("helvetica", "normal");

        doc.setFontSize(7);
        doc.setFont("helvetica", "bold");
        doc.text("OJO", margin, yPos);
        doc.text("ESFERA", margin + 18, yPos);
        doc.text("CIL.", margin + 36, yPos);
        doc.text("EJE", margin + 52, yPos);
        yPos += 3;
        doc.setFont("helvetica", "normal");

        if (medidas.cercaDerecho) {
          const od = medidas.cercaDerecho;
          doc.text("OD", margin, yPos);
          doc.text(od.esfera || '—', margin + 18, yPos);
          doc.text(od.cilindro || '—', margin + 36, yPos);
          doc.text(od.eje || '—', margin + 52, yPos);
          yPos += 3.5;
        }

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

      const dipAddItems: string[] = [];
      if (medidas.dip) dipAddItems.push(`DIP: ${medidas.dip}mm`);
      if (medidas.add) dipAddItems.push(`ADD: ${medidas.add}`);
      if (dipAddItems.length > 0) {
        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");
        doc.text(dipAddItems.join(' | '), margin, yPos);
        yPos += 4;
      }

      doc.line(margin, yPos, pageWidth - margin, yPos);
      yPos += 4;
    }

    // ========== DETALLE DE PRODUCTOS (SIN TÍTULO, SIN PRECIOS) ==========
    yPos = this.generarDetalleProductos(doc, venta, margin, pageWidth, yPos);

    // ============================================
    // CAMBIO 2: Agregar sección de totales al final
    // del PDF de laboratorio (igual que en el PDF
    // de pago: subtotal, descuento, total, pagado,
    // saldo).
    // ============================================
    const saldo = venta.total - venta.montoPagado;
    const descuento = venta.descuento || 0;
    const subtotal = venta.subtotal || venta.total + descuento;
    const estaCancelado = saldo <= 0;

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor("#000000");

    if (descuento > 0) {
      doc.text(`SUB TOTAL: Bs ${subtotal.toFixed(2)}`, margin, yPos);
      yPos += 4;
      doc.text(`DESCUENTO: Bs ${descuento.toFixed(2)}`, margin, yPos);
      yPos += 4;
    }

    doc.setFont("helvetica", "bold");
    doc.text(`TOTAL: Bs ${venta.total.toFixed(2)}`, margin, yPos);
    yPos += 4;
    doc.setFont("helvetica", "normal");

    doc.text(`PAGADO: Bs ${venta.montoPagado.toFixed(2)}`, margin, yPos);
    yPos += 4;

    doc.setFont("helvetica", "bold");
    doc.setTextColor("#000000");

    if (saldo > 0) {
      doc.text(`SALDO: Bs ${saldo.toFixed(2)}`, margin, yPos);
      yPos += 4;
    } else {
      doc.text(`SALDO: Bs 0.00`, margin, yPos);
      yPos += 4;
    }
    doc.setTextColor("#000000");
    doc.setFont("helvetica", "normal");

    if (estaCancelado) {
      const selloX = pageWidth - margin - 35;
      const selloY = yPos - 10;

      doc.setDrawColor("#000000");
      doc.setLineWidth(0.8);
      doc.rect(selloX, selloY, 30, 8);

      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor("#000000");
      doc.text("CANCELADO", selloX + 15, selloY + 6, { align: "center" });
    } else {
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor("#000000");
      doc.text(`SALDO PENDIENTE: Bs ${saldo.toFixed(2)}`, margin, yPos + 6);
      yPos += 8;
    }

    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    doc.setFontSize(8);
    doc.setTextColor("#000000");
    doc.text(`Registrado por: ${venta.registradoPor || 'No registrado'}`, margin, yPos);
    yPos += 8;

    if (tieneLentes) {
      doc.setFontSize(6);
      doc.setTextColor("#000000");
      doc.setFont("helvetica", "italic");
    }

    return doc;
  }

  // ========== GENERAR PDF DE PAGO (VENTA) ==========
  private static async generarPDFPago(venta: VentaData): Promise<jsPDF> {
    const doc = new jsPDF({
      unit: "mm",
      format: [80, 297]
    });

    const pageWidth = 80;
    const margin = 5;
    let yPos = 5;

    const fechaFormateada = this.formatearFechaSeguro(venta.fechaVenta);

    doc.setFontSize(16);
    doc.setTextColor("#000000");
    doc.setFont("helvetica", "bold");
    const titulo = venta.codigoVenta || 'VENTA';
    doc.text(titulo, pageWidth / 2, yPos + 10, { align: "center" });
    yPos += 14;

    doc.setDrawColor("#000000");
    doc.setLineWidth(0.3);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor("#000000");

    const tiendaText2 = `TIENDA: ${venta.tiendaNombre || 'No especificada'}${venta.tiendaCelular ? `  numero: ${venta.tiendaCelular}` : ''}`;
    const tiendaLineas2 = doc.splitTextToSize(tiendaText2, pageWidth - margin * 2);
    doc.text(tiendaLineas2, margin, yPos);
    yPos += 5 * tiendaLineas2.length;

    doc.setDrawColor("#000000");
    doc.setLineWidth(0.3);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    doc.setFont("helvetica", "normal");
    const nombreText2 = `NOMBRE: ${venta.clientName}`;
    doc.text(nombreText2, margin, yPos);
    yPos += 5;
    if (venta.clientPhone) {
      doc.text(`Celular: ${venta.clientPhone}`, margin, yPos);
      yPos += 5;
    }

    const fechaText2 = `FECHA: ${fechaFormateada}`;
    doc.text(fechaText2, margin, yPos);
    yPos += 5;

    const yPosLogo = yPos;

    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    await this.agregarLogoFondo(doc, yPosLogo, venta.tiendaLogo);

    // ========== DETALLE DE PRODUCTOS (SIN TÍTULO, SIN PRECIOS) ==========
    yPos = this.generarDetalleProductos(doc, venta, margin, pageWidth, yPos);

    // ========== SECCIÓN DE TOTALES ==========
    const saldo = venta.total - venta.montoPagado;
    const descuento = venta.descuento || 0;
    const subtotal = venta.subtotal || venta.total + descuento;
    const estaCancelado = saldo <= 0;

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor("#000000");

    if (descuento > 0) {
      doc.text(`SUB TOTAL: Bs ${subtotal.toFixed(2)}`, margin, yPos);
      yPos += 4;
      doc.text(`DESCUENTO: Bs ${descuento.toFixed(2)}`, margin, yPos);
      yPos += 4;
    }

    doc.setFont("helvetica", "bold");
    doc.text(`TOTAL: Bs ${venta.total.toFixed(2)}`, margin, yPos);
    yPos += 4;
    doc.setFont("helvetica", "normal");

    doc.text(`PAGADO: Bs ${venta.montoPagado.toFixed(2)}`, margin, yPos);
    yPos += 4;

    doc.setFont("helvetica", "bold");
    doc.setTextColor("#000000");
    
    if (saldo > 0) {
      doc.text(`SALDO: Bs ${saldo.toFixed(2)}`, margin, yPos);
      yPos += 4;
    } else {
      doc.text(`SALDO: Bs 0.00`, margin, yPos);
      yPos += 4;
    }
    doc.setTextColor("#000000");
    doc.setFont("helvetica", "normal");

    if (estaCancelado) {
      const selloX = pageWidth - margin - 35;
      const selloY = yPos - 10;
      
      doc.setDrawColor("#000000");
      doc.setLineWidth(0.8);
      doc.rect(selloX, selloY, 30, 8);
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor("#000000");
      doc.text("CANCELADO", selloX + 15, selloY + 6, { align: "center" });
    } else {
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor("#000000");
      doc.text(`SALDO PENDIENTE: Bs ${saldo.toFixed(2)}`, margin, yPos + 6);
      yPos += 8;
    }

    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    doc.setFontSize(8);
    doc.setTextColor("#000000");
    doc.setFont("helvetica", "normal");
    doc.text(`Registrado por: ${venta.registradoPor || 'No registrado'}`, margin, yPos);
    yPos += 8;

    doc.setFontSize(6);
    doc.setTextColor("#000000");
    doc.setFont("helvetica", "italic");
    
    const textoAdvertencia = "Conserve esta copia por 30 días";
    const textoAdvertencia2 = "para cualquier reclamo o mantenimiento.";
    
    doc.text(textoAdvertencia, pageWidth / 2, yPos + 3, { align: "center" });
    doc.text(textoAdvertencia2, pageWidth / 2, yPos + 8, { align: "center" });

    return doc;
  }

  // ========== GENERAR PDF DE PAGO DESDE ENTREGA ==========
  static async generarDesdeEntrega(entrega: any): Promise<jsPDF> {
    let lentes: LenteItem[] = [];
    
    if (entrega.lentes && entrega.lentes.length > 0) {
      lentes = entrega.lentes.map((l: any) => ({
        tipo: l.tipo || entrega.sistemaLente || 'No especificado',
        materialNombre: l.materialNombre || entrega.materialName || 'Sin material',
        frameNombre: l.frameNombre || entrega.frameName || '',
        frameCodigo: l.frameCodigo || '',
        franela: l.franela || '',
        estuche: l.estuche || '',
        precioTotal: l.precioTotal || 0,
      }));
    } else if (entrega.materialName && entrega.materialName !== 'Sin material') {
      lentes = [{
        tipo: entrega.sistemaLente || 'No especificado',
        materialNombre: entrega.materialName,
        frameNombre: entrega.frameName || '',
        frameCodigo: '',
        franela: entrega.accesorios?.franela || '',
        estuche: entrega.accesorios?.estuche || '',
        precioTotal: entrega.total || 0,
      }];
    }

    let productos: ProductoItem[] = [];
    if (entrega.productos && entrega.productos.length > 0) {
      productos = entrega.productos.map((p: any) => ({
        nombre: p.nombre,
        precio: p.precio || 0,
        cantidad: p.cantidad || 1,
      }));
    }

    const ventaData: VentaData = {
      codigoVenta: entrega.ventaId || entrega.id,
      clientName: entrega.clientName,
      clientPhone: entrega.clientPhone || entrega.celular || "",
      fechaVenta: entrega.fechaVenta || entrega.fechaVentaRaw || new Date().toISOString(),
      sistemaLente: entrega.sistemaLente || 'No especificado',
      materialName: entrega.materialName || 'Sin material',
      frameName: entrega.frameName || 'Sin montura',
      accesorios: entrega.accesorios,
      total: entrega.total || 0,
      montoPagado: entrega.montoPagado || 0,
      subtotal: entrega.subtotal || entrega.total || 0,
      descuento: entrega.descuento || 0,
      tiendaNombre: entrega.tiendaNombre || 'No especificada',
      tiendaCelular: entrega.tiendaCelular || entrega.tiendaTelefono || "",
      registradoPor: entrega.registradoPor || 'No registrado',
      medidas: entrega.medidas,
      lentes: lentes,
      productos: productos,
      tiendaLogo: entrega.tiendaLogo || null,
    };

    return await this.generarPDFPago(ventaData);
  }

  // ========== GENERAR PDF DE ENTREGA DESDE ENTREGA ==========
  static async generarDesdeEntregaLaboratorio(entrega: any): Promise<jsPDF> {
    let lentes: LenteItem[] = [];
    
    if (entrega.lentes && entrega.lentes.length > 0) {
      lentes = entrega.lentes.map((l: any) => ({
        tipo: l.tipo || entrega.sistemaLente || 'No especificado',
        materialNombre: l.materialNombre || entrega.materialName || 'Sin material',
        frameNombre: l.frameNombre || entrega.frameName || '',
        frameCodigo: l.frameCodigo || '',
        franela: l.franela || '',
        estuche: l.estuche || '',
        precioTotal: l.precioTotal || 0,
      }));
    } else if (entrega.materialName && entrega.materialName !== 'Sin material') {
      lentes = [{
        tipo: entrega.sistemaLente || 'No especificado',
        materialNombre: entrega.materialName,
        frameNombre: entrega.frameName || '',
        frameCodigo: '',
        franela: entrega.accesorios?.franela || '',
        estuche: entrega.accesorios?.estuche || '',
        precioTotal: entrega.total || 0,
      }];
    }

    let productos: ProductoItem[] = [];
    if (entrega.productos && entrega.productos.length > 0) {
      productos = entrega.productos.map((p: any) => ({
        nombre: p.nombre,
        precio: p.precio || 0,
        cantidad: p.cantidad || 1,
      }));
    }

    const ventaData: VentaData = {
      codigoVenta: entrega.ventaId || entrega.id,
      clientName: entrega.clientName,
      clientPhone: entrega.clientPhone || entrega.celular || "",
      fechaVenta: entrega.fechaVenta || entrega.fechaVentaRaw || new Date().toISOString(),
      sistemaLente: entrega.sistemaLente || 'No especificado',
      materialName: entrega.materialName || 'Sin material',
      frameName: entrega.frameName || 'Sin montura',
      accesorios: entrega.accesorios,
      total: entrega.total || 0,
      montoPagado: entrega.montoPagado || 0,
      subtotal: entrega.subtotal || entrega.total || 0,
      descuento: entrega.descuento || 0,
      tiendaNombre: entrega.tiendaNombre || 'No especificada',
      tiendaCelular: entrega.tiendaCelular || entrega.tiendaTelefono || "",
      registradoPor: entrega.registradoPor || 'No registrado',
      medidas: entrega.medidas,
      lentes: lentes,
      productos: productos,
      tiendaLogo: entrega.tiendaLogo || null,
    };

    return await this.generarPDFEntrega(ventaData);
  }

  // ========== IMPRIMIR UN PDF CON IFRAME OCULTO ==========
  private static imprimirPDFConIframe(doc: jsPDF): Promise<void> {
    return new Promise((resolve) => {
      const pdfBlob = doc.output('blob');
      const url = URL.createObjectURL(pdfBlob);
      
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.left = '-9999px';
      iframe.style.top = '-9999px';
      iframe.style.width = '1px';
      iframe.style.height = '1px';
      iframe.style.border = 'none';
      iframe.src = url;
      document.body.appendChild(iframe);
      
      iframe.onload = () => {
        setTimeout(() => {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          
          setTimeout(() => {
            if (iframe.parentNode) {
              document.body.removeChild(iframe);
            }
            URL.revokeObjectURL(url);
            resolve();
          }, 3000);
        }, 500);
      };
    });
  }

  // ========== PROCESAR COLA DE IMPRESIÓN ==========
  private static async procesarCola() {
    if (this.imprimiendo || this.colaImpresion.length === 0) return;
    
    this.imprimiendo = true;
    
    try {
      while (this.colaImpresion.length > 0) {
        const doc = this.colaImpresion.shift();
        if (doc) {
          await this.imprimirPDFConIframe(doc);
          if (this.colaImpresion.length > 0) {
            await new Promise(resolve => setTimeout(resolve, 1500));
          }
        }
      }
    } catch (error) {
      console.error('Error en cola de impresión:', error);
    } finally {
      this.imprimiendo = false;
    }
  }

  // ========== MÉTODO PRINCIPAL ==========
  static async imprimir(venta: VentaData) {
    const tieneLentes = venta.lentes && venta.lentes.length > 0 && 
      venta.lentes.some(l => l.materialNombre && l.materialNombre !== 'Sin material');

    if (!tieneLentes) {
      const doc = await this.generarPDFPago(venta);
      this.colaImpresion.push(doc);
      await this.procesarCola();
      return;
    }

    const docEntrega = await this.generarPDFEntrega(venta);
    const docPago = await this.generarPDFPago(venta);
    
    this.colaImpresion.push(docEntrega);
    this.colaImpresion.push(docPago);
    
    await this.procesarCola();
  }

  // ========== MÉTODO PARA IMPRIMIR DESDE ENTREGAS (SOLO LABORATORIO) ==========
  static async imprimirDesdeEntrega(entrega: any) {
    const doc = await this.generarDesdeEntregaLaboratorio(entrega);
    this.colaImpresion.push(doc);
    await this.procesarCola();
  }

  // ========== MÉTODO PARA IMPRIMIR DESDE PAGOS (SOLO VENTA) ==========
  static async imprimirDesdePago(entrega: any) {
    const doc = await this.generarDesdeEntrega(entrega);
    this.colaImpresion.push(doc);
    await this.procesarCola();
  }
}