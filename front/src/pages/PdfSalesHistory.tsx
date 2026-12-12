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

export class PdfSalesHistory {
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

    const tiendaText = `TIENDA: ${venta.tiendaNombre || 'No especificada'}`;
    doc.text(tiendaText, margin, yPos);
    yPos += 5;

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

      if (medidas.cercaDerecho || medidas.cercaIzquierdo) {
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

    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor("#000000");

    if (tieneLentes && venta.lentes) {
      venta.lentes.forEach((lente, index) => {
        doc.setFont("helvetica", "bold");
        doc.text(`LENTE ${index + 1} (${lente.tipo})`, margin, yPos);
        yPos += 4;
        
        doc.setFont("helvetica", "normal");
        
        if (lente.materialNombre && lente.materialNombre !== 'Sin material') {
          doc.text(`ORGANICO: ${lente.materialNombre}`, margin + 2, yPos);
          yPos += 4;
        }
        
        if (lente.frameNombre) {
          const frameText = lente.frameCodigo 
            ? `MONTURA: ${lente.frameCodigo} - ${lente.frameNombre}`
            : `MONTURA: ${lente.frameNombre}`;
          doc.text(frameText, margin + 2, yPos);
          yPos += 4;
        }
        
        if (lente.franela) {
          doc.text(`FRANELA: ${lente.franela}`, margin + 2, yPos);
          yPos += 4;
        }
        
        if (lente.estuche) {
          doc.text(`ESTUCHE: ${lente.estuche}`, margin + 2, yPos);
          yPos += 4;
        }
        
        if (lente.precioTotal > 0) {
          doc.setFont("helvetica", "bold");
          doc.text(`TOTAL LENTE: Bs ${lente.precioTotal.toFixed(2)}`, margin + 2, yPos);
          yPos += 4;
          doc.setFont("helvetica", "normal");
        }
        
        if (index < venta.lentes.length - 1) {
          doc.setDrawColor("#000000");
          doc.setLineWidth(0.1);
          doc.line(margin + 2, yPos - 2, pageWidth - margin - 2, yPos - 2);
        }
      });
    }

    if (venta.productos && venta.productos.length > 0) {
      if (tieneLentes) {
        doc.line(margin, yPos, pageWidth - margin, yPos);
        yPos += 4;
        doc.setFont("helvetica", "bold");
        doc.text("PRODUCTOS ADICIONALES", margin, yPos);
        yPos += 4;
      } else {
        doc.setFont("helvetica", "bold");
        doc.text("PRODUCTOS ADICIONALES", margin, yPos);
        yPos += 4;
      }
      doc.setFont("helvetica", "normal");
      
      venta.productos.forEach((producto) => {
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

    if (!tieneLentes && (!venta.productos || venta.productos.length === 0)) {
      doc.setFont("helvetica", "normal");
      doc.text("No hay productos registrados", margin + 2, yPos);
      yPos += 4;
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

    const tiendaText2 = `TIENDA: ${venta.tiendaNombre || 'No especificada'}`;
    doc.text(tiendaText2, margin, yPos);
    yPos += 5;

    doc.setDrawColor("#000000");
    doc.setLineWidth(0.3);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    doc.setFont("helvetica", "normal");
    const nombreText2 = `NOMBRE: ${venta.clientName}`;
    doc.text(nombreText2, margin, yPos);
    yPos += 5;

    const fechaText2 = `FECHA: ${fechaFormateada}`;
    doc.text(fechaText2, margin, yPos);
    yPos += 5;

    const yPosLogo = yPos;

    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    await this.agregarLogoFondo(doc, yPosLogo, venta.tiendaLogo);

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
      registradoPor: entrega.registradoPor || 'No registrado',
      medidas: entrega.medidas,
      lentes: lentes,
      productos: productos,
      tiendaLogo: entrega.tiendaLogo || null,
    };

    return await this.generarPDFEntrega(ventaData);
  }

  // ========== DESCARGAR UN PDF ==========
  private static descargarPDF(doc: jsPDF, nombreArchivo: string = 'venta.pdf'): void {
    doc.save(nombreArchivo);
  }

  // ========== MÉTODO PRINCIPAL - generar (implementado) ==========
  static async generar(ventaData: any): Promise<void> {
    // Convertir los datos de venta al formato VentaData
    const venta: VentaData = {
      codigoVenta: ventaData.codigoVenta || 'N/A',
      clientName: ventaData.clientName || 'Cliente',
      fechaVenta: ventaData.fechaVenta || new Date().toISOString(),
      sistemaLente: ventaData.sistemaLente || 'No especificado',
      materialName: ventaData.materialName || 'Sin material',
      frameName: ventaData.frameName || 'Sin montura',
      accesorios: ventaData.accesorios,
      total: ventaData.total || 0,
      montoPagado: ventaData.montoPagado || 0,
      subtotal: ventaData.subtotal || 0,
      descuento: ventaData.descuento || 0,
      tiendaNombre: ventaData.tiendaNombre || 'No especificada',
      registradoPor: ventaData.registradoPor || 'No registrado',
      medidas: ventaData.medidas,
      lentes: ventaData.lentes || [],
      productos: ventaData.productos || [],
      tiendaLogo: ventaData.tiendaLogo || null,
    };

    // Verificar si tiene lentes
    const tieneLentes = venta.lentes && venta.lentes.length > 0 && 
      venta.lentes.some(l => l.materialNombre && l.materialNombre !== 'Sin material');

    if (!tieneLentes) {
      const doc = await this.generarPDFPago(venta);
      const fileName = `venta_${venta.codigoVenta || 'sin_codigo'}.pdf`;
      this.descargarPDF(doc, fileName);
      return;
    }

    // Si tiene lentes, generar ambos PDFs
    const docEntrega = await this.generarPDFEntrega(venta);
    const docPago = await this.generarPDFPago(venta);
    
    const baseName = `venta_${venta.codigoVenta || 'sin_codigo'}`;
    this.descargarPDF(docEntrega, `${baseName}_laboratorio.pdf`);
    this.descargarPDF(docPago, `${baseName}_pago.pdf`);
  }

  // ========== MÉTODO PARA DESCARGAR DESDE ENTREGAS (SOLO LABORATORIO) ==========
  static async descargarDesdeEntrega(entrega: any, nombreArchivo?: string) {
    const doc = await this.generarDesdeEntregaLaboratorio(entrega);
    const fileName = nombreArchivo || `entrega_${entrega.ventaId || entrega.id || 'sin_codigo'}_laboratorio.pdf`;
    this.descargarPDF(doc, fileName);
  }

  // ========== MÉTODO PARA DESCARGAR DESDE PAGOS (SOLO VENTA) ==========
  static async descargarDesdePago(entrega: any, nombreArchivo?: string) {
    const doc = await this.generarDesdeEntrega(entrega);
    const fileName = nombreArchivo || `pago_${entrega.ventaId || entrega.id || 'sin_codigo'}.pdf`;
    this.descargarPDF(doc, fileName);
  }

  // ========== MÉTODO PARA DESCARGAR AMBOS PDFS (ENTREGA + PAGO) DESDE UNA ENTREGA ==========
  static async descargarAmbosDesdeEntrega(entrega: any, nombreBase?: string) {
    const docEntrega = await this.generarDesdeEntregaLaboratorio(entrega);
    const docPago = await this.generarDesdeEntrega(entrega);
    
    const baseName = nombreBase || `venta_${entrega.ventaId || entrega.id || 'sin_codigo'}`;
    this.descargarPDF(docEntrega, `${baseName}_laboratorio.pdf`);
    this.descargarPDF(docPago, `${baseName}_pago.pdf`);
  }

  // ========== MÉTODO PARA DESCARGAR UN SOLO PDF (LABORATORIO O PAGO) ==========
  static async descargarUnico(venta: VentaData, tipo: 'laboratorio' | 'pago', nombreArchivo?: string) {
    let doc: jsPDF;
    let defaultName: string;
    
    if (tipo === 'laboratorio') {
      doc = await this.generarPDFEntrega(venta);
      defaultName = `laboratorio_${venta.codigoVenta || 'sin_codigo'}.pdf`;
    } else {
      doc = await this.generarPDFPago(venta);
      defaultName = `pago_${venta.codigoVenta || 'sin_codigo'}.pdf`;
    }
    
    const fileName = nombreArchivo || defaultName;
    this.descargarPDF(doc, fileName);
  }
}