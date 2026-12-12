export interface Client {
  id: string;
  nombre: string;
  apellidos: string;
  carnet: string;
  celular: string;
  createdAt: string;
}

export interface EyeMeasurement {
  esfera: string;
  cilindro: string;
  eje: string;
  av: string;
}

export interface Prescription {
  tipoVision: "Lejos" | "Cerca";
  sistemaLente: "Monofocal" | "Bifocal" | "Progresivo";
  ojoDerecho: EyeMeasurement;
  ojoIzquierdo: EyeMeasurement;
  dip: string;
  add: string;
}

export interface Material {
  id: string;
  nombre: string;
  categoria: string;
  precioBase: number;
  precioCompra: number;
  precioVenta: number;
  margen: number;
}

export interface BodegaItem {
  id: string;
  nombre: string;
  categoria: string;
  precioCompra: number;
  precioVenta: number;
  margen: number;
  stock: number;
  tienda?: string;
}

export interface Frame {
  id: string;
  codigo: string;
  nombre: string;
  marca: string;
  precio: number;
  stock: number;
}

export interface Sale {
  id: string;
  clientId: string;
  clientName: string;
  prescription: Prescription;
  materialId: string;
  materialName: string;
  frameId: string;
  frameName: string;
  precioLentes: number;
  precioMontura: number;
  descuento: number;
  total: number;
  metodoPago: "QR" | "Efectivo";
  fecha: string;
  vendedor: string;
}

export interface CashMovement {
  id: string;
  tipo: "Ingreso" | "Egreso";
  monto: number;
  concepto: string;
  fecha: string;
  metodoPago: "QR" | "Efectivo";
}

export interface User {
  id: string;
  nombre: string;
  username: string;
  role: string;
  estado: "Activo" | "Inactivo";
}

// ─── Mock Data ──────────────────────────────────────────

export const mockClients: Client[] = [
  { id: "1", nombre: "Juan", apellidos: "Pérez García", carnet: "1234567", celular: "71234567", createdAt: "2025-01-15" },
  { id: "2", nombre: "Ana", apellidos: "Rodríguez Mamani", carnet: "2345678", celular: "72345678", createdAt: "2025-02-01" },
  { id: "3", nombre: "Carlos", apellidos: "Quispe Flores", carnet: "3456789", celular: "73456789", createdAt: "2025-02-10" },
  { id: "4", nombre: "Laura", apellidos: "Fernández Cruz", carnet: "4567890", celular: "74567890", createdAt: "2025-03-05" },
  { id: "5", nombre: "Roberto", apellidos: "Chávez Morales", carnet: "5678901", celular: "75678901", createdAt: "2025-03-12" },
];

export const mockMaterials: Material[] = [
  { id: "1", nombre: "Orgánico CR-39", categoria: "Orgánico", precioBase: 80, precioCompra: 40, precioVenta: 80, margen: 50 },
  { id: "2", nombre: "Policarbonato", categoria: "Policarbonato", precioBase: 120, precioCompra: 60, precioVenta: 120, margen: 50 },
  { id: "3", nombre: "Blue Blocker", categoria: "Blue Blocker", precioBase: 150, precioCompra: 70, precioVenta: 150, margen: 53.3 },
  { id: "4", nombre: "High Index 1.67", categoria: "High Index", precioBase: 200, precioCompra: 100, precioVenta: 200, margen: 50 },
  { id: "5", nombre: "Fotocromático", categoria: "Fotocromático", precioBase: 180, precioCompra: 85, precioVenta: 180, margen: 52.8 },
  { id: "6", nombre: "Progresivo Orgánico", categoria: "Progresivo", precioBase: 250, precioCompra: 120, precioVenta: 250, margen: 52 },
  { id: "7", nombre: "Progresivo Digital", categoria: "Progresivo", precioBase: 400, precioCompra: 180, precioVenta: 400, margen: 55 },
];

export const mockBodegaItems: BodegaItem[] = [
  { id: "B1", nombre: "Orgánico CR-39", categoria: "Orgánico", precioCompra: 40, precioVenta: 80, margen: 50, stock: 50 },
  { id: "B2", nombre: "Policarbonato", categoria: "Policarbonato", precioCompra: 60, precioVenta: 120, margen: 50, stock: 30 },
  { id: "B3", nombre: "Blue Blocker", categoria: "Blue Blocker", precioCompra: 70, precioVenta: 150, margen: 53.3, stock: 25 },
  { id: "B4", nombre: "High Index 1.67", categoria: "High Index", precioCompra: 100, precioVenta: 200, margen: 50, stock: 15 },
  { id: "B5", nombre: "Fotocromático", categoria: "Fotocromático", precioCompra: 85, precioVenta: 180, margen: 52.8, stock: 20 },
  { id: "B6", nombre: "Classic Round", categoria: "Montura", precioCompra: 70, precioVenta: 150, margen: 53.3, stock: 12 },
  { id: "B7", nombre: "Modern Square", categoria: "Montura", precioCompra: 90, precioVenta: 200, margen: 55, stock: 8 },
  { id: "B8", nombre: "Aviator Gold", categoria: "Montura", precioCompra: 150, precioVenta: 320, margen: 53.1, stock: 5 },
];

export const mockFrames: Frame[] = [
  { id: "1", codigo: "MF-001", nombre: "Classic Round", marca: "OptiStyle", precio: 150, stock: 12 },
  { id: "2", codigo: "MF-002", nombre: "Modern Square", marca: "VisionPro", precio: 200, stock: 8 },
  { id: "3", codigo: "MF-003", nombre: "Aviator Gold", marca: "LuxView", precio: 320, stock: 5 },
  { id: "4", codigo: "MF-004", nombre: "Cat Eye Rosa", marca: "FemStyle", precio: 180, stock: 15 },
  { id: "5", codigo: "MF-005", nombre: "Sport Flex", marca: "ActiveVision", precio: 250, stock: 10 },
  { id: "6", codigo: "MF-006", nombre: "Titanium Ultra", marca: "LuxView", precio: 450, stock: 3 },
];

export const mockSales: Sale[] = [
  {
    id: "V001", clientId: "1", clientName: "Juan Pérez García",
    prescription: { tipoVision: "Lejos", sistemaLente: "Monofocal", ojoDerecho: { esfera: "-2.00", cilindro: "-0.50", eje: "180", av: "20/20" }, ojoIzquierdo: { esfera: "-1.75", cilindro: "-0.25", eje: "170", av: "20/20" }, dip: "63", add: "" },
    materialId: "2", materialName: "Policarbonato", frameId: "1", frameName: "Classic Round",
    precioLentes: 240, precioMontura: 150, descuento: 20, total: 370, metodoPago: "Efectivo",
    fecha: "2025-02-20", vendedor: "María López"
  },
  {
    id: "V002", clientId: "2", clientName: "Ana Rodríguez Mamani",
    prescription: { tipoVision: "Cerca", sistemaLente: "Progresivo", ojoDerecho: { esfera: "+1.50", cilindro: "-0.75", eje: "90", av: "20/25" }, ojoIzquierdo: { esfera: "+1.25", cilindro: "-0.50", eje: "85", av: "20/25" }, dip: "61", add: "+2.00" },
    materialId: "6", materialName: "Progresivo Orgánico", frameId: "4", frameName: "Cat Eye Rosa",
    precioLentes: 500, precioMontura: 180, descuento: 0, total: 680, metodoPago: "QR",
    fecha: "2025-02-22", vendedor: "María López"
  },
  {
    id: "V003", clientId: "3", clientName: "Carlos Quispe Flores",
    prescription: { tipoVision: "Lejos", sistemaLente: "Monofocal", ojoDerecho: { esfera: "-4.00", cilindro: "-1.25", eje: "175", av: "20/20" }, ojoIzquierdo: { esfera: "-3.50", cilindro: "-1.00", eje: "5", av: "20/20" }, dip: "65", add: "" },
    materialId: "4", materialName: "High Index 1.67", frameId: "2", frameName: "Modern Square",
    precioLentes: 400, precioMontura: 200, descuento: 50, total: 550, metodoPago: "Efectivo",
    fecha: "2025-02-24", vendedor: "Dr. Carlos Mendoza"
  },
];

export const mockCashMovements: CashMovement[] = [
  { id: "C001", tipo: "Ingreso", monto: 370, concepto: "Venta V001 - Juan Pérez", fecha: "2025-02-20", metodoPago: "Efectivo" },
  { id: "C002", tipo: "Ingreso", monto: 680, concepto: "Venta V002 - Ana Rodríguez", fecha: "2025-02-22", metodoPago: "QR" },
  { id: "C003", tipo: "Egreso", monto: 150, concepto: "Compra de insumos", fecha: "2025-02-23", metodoPago: "Efectivo" },
  { id: "C004", tipo: "Ingreso", monto: 550, concepto: "Venta V003 - Carlos Quispe", fecha: "2025-02-24", metodoPago: "Efectivo" },
];

export const mockUsers: User[] = [
  { id: "1", nombre: "Dr. Carlos Mendoza", username: "admin", role: "Administrador", estado: "Activo" },
  { id: "2", nombre: "María López", username: "vendedor", role: "Vendedor", estado: "Activo" },
  { id: "3", nombre: "Pedro Sánchez", username: "pedro", role: "Vendedor", estado: "Inactivo" },
];
