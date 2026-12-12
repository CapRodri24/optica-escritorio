// PdfMedidas.tsx
import { jsPDF } from "jspdf";
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

interface EyeMeasurement {
  esfera: string;
  cilindro: string;
  eje: string;
  av: string;
}

interface MedidasData {
  nombreCompleto: string;
  carnet: string;
  celular: string;
  medidas: {
    lejosDerecho?: EyeMeasurement;
    lejosIzquierdo?: EyeMeasurement;
    cercaDerecho?: EyeMeasurement;
    cercaIzquierdo?: EyeMeasurement;
    dip?: string;
    add?: string;
  };
  fecha: string;
}

export class PdfMedidas {
  private static construirDoc(data: MedidasData): jsPDF {
    const doc = new jsPDF({
      unit: "mm",
      format: [80, 297]
    });

    const pageWidth = 80;
    const margin = 5;
    let yPos = 5;

    // ========== ENCABEZADO ==========
    doc.setFontSize(14);
    doc.setTextColor("#000000");
    doc.setFont("helvetica", "bold");
    doc.text("MEDIDAS OFTÁLMICAS", pageWidth / 2, yPos + 8, { align: "center" });
    yPos += 12;

    doc.setDrawColor("#000000");
    doc.setLineWidth(0.3);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    // ========== DATOS DEL CLIENTE ==========
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("DATOS DEL CLIENTE", margin, yPos);
    yPos += 4;
    
    doc.setFont("helvetica", "normal");
    doc.text(`Nombre: ${data.nombreCompleto}`, margin, yPos);
    yPos += 4;
    
    if (data.carnet) {
      doc.text(`Carnet: ${data.carnet}`, margin, yPos);
      yPos += 4;
    }
    
    if (data.celular) {
      doc.text(`Celular: ${data.celular}`, margin, yPos);
      yPos += 4;
    }

    doc.text(`Fecha: ${data.fecha}`, margin, yPos);
    yPos += 4;

    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 4;

    // ========== MEDIDAS ==========
    const medidas = data.medidas;

    // LEJOS
    if (medidas.lejosDerecho || medidas.lejosIzquierdo) {
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor("#000000");
      doc.text("LEJOS", pageWidth / 2, yPos, { align: "center" });
      yPos += 4;
      
      doc.setTextColor("#000000");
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

    // CERCA
    if (medidas.cercaDerecho || medidas.cercaIzquierdo) {
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor("#000000");
      doc.text("CERCA", pageWidth / 2, yPos, { align: "center" });
      yPos += 4;
      
      doc.setTextColor("#000000");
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

    // DIP y ADD
    const dipAddItems: string[] = [];
    if (medidas.dip) dipAddItems.push(`DIP: ${medidas.dip}mm`);
    if (medidas.add) dipAddItems.push(`ADD: ${medidas.add}`);
    if (dipAddItems.length > 0) {
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor("#000000");
      doc.text(dipAddItems.join(' | '), margin, yPos);
      yPos += 4;
    }

    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 6;

    doc.setFontSize(6);
    doc.setTextColor("#000000");
    doc.setFont("helvetica", "italic");
    doc.text(
      "Documento de medidas oftálmicas",
      pageWidth / 2,
      yPos + 5,
      { align: "center" }
    );

    return doc;
  }

  static descargar(data: MedidasData) {
    const doc = PdfMedidas.construirDoc(data);
    const nombreLimpio = data.nombreCompleto.replace(/\s/g, "_");
    doc.save(`Medidas_${nombreLimpio}_${data.fecha}.pdf`);
  }

  static imprimir(data: MedidasData) {
    const doc = PdfMedidas.construirDoc(data);
    const blob = doc.output("blob");
    const url = URL.createObjectURL(blob);

    // Crear iframe oculto en la misma página (no abre pestaña)
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.style.visibility = "hidden";
    iframe.src = url;
    document.body.appendChild(iframe);

    const cleanup = () => {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        URL.revokeObjectURL(url);
      }, 1000);
    };

    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (e) {
        console.error("Error al imprimir:", e);
      }
      cleanup();
    };
  }
}