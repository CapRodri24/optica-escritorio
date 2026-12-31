// src/pages/Sales.tsx
import { GuiaVenta } from "@/components/GuiaVenta";
import { mensajeCliente, ponerCliente, useCrearClienteSinDuplicados } from "@/components/ClientesSimilares";
import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import SalesProducts, { faltaEnLente, LenteAdicional, ProductoAdicional, AccesoriosLente } from "./salesproducts";
import { Search, UserPlus, Check, Eye, Package, User, AlertCircle, X, Store } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription, 
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import ResumenSales from "./resumensales";
import { useAuth } from "@/context/AuthContext";
import { useStore, TIENDAS } from "@/context/StoreContext";
import ClientForm, { ClientFormData } from "./ClientForm";
import { descargar, hojasVenta, logoComoDataUrl, pdfVenta, type Ticket } from "@/lib/tickets";
import { useImpresionPorHojas } from "@/components/ImpresionPorHojas";
import { useIsMobile } from "@/hooks/use-mobile";
import { completarMedidas, esSoloCerca } from "@/lib/medidas";
import { useBorradorMedidas } from "@/hooks/useBorradorMedidas";

// ============================================
// IMPORTAR MedidasOftalmicas + helpers compartidos
// ============================================
import {
  MedidasOftalmicas,
  MedidaGuardada,
  getClientMeasurements,
  filterClientsStrict,
  getAddValue,
} from "@/components/MedidasOftalmicas";

import {
  registerSale,
  VentaData,
  TipoLente,
  isTipoLejos,
  generarCodigoVenta,
  EyeMeasurement,
} from "@/api/NuevaVentaApi";

import {
  getClients,
  searchClients,
  createClient,
  updateClient,
  Client,
  emptyEye,
  isEyeMeasurementComplete,
} from "@/api/ClientesApi";

// ============================================
// IMPORTAR EL API DE CAJA (ya existente y probado)
// ============================================
import { getCashBox } from "@/api/CajaApi";

// ============================================
// HELPER: VALIDAR SI EL ADD ES VÁLIDO (> 0)
// ============================================
// Cerca se considera cuando ADD > 0, o cuando la medida se toma solo de cerca.
const isAddPositive = (addValue: string | null | undefined): boolean => {
  if (!addValue) return false;
  const cleaned = addValue.toString().trim().replace(",", ".");
  if (!cleaned || cleaned === "+" || cleaned === "-" || cleaned === ".") return false;
  const num = parseFloat(cleaned);
  return !isNaN(num) && num > 0;
};

// ============================================
// CACHÉ DE NOMBRES (sincronizado con salesproducts y resumensales)
// ============================================

const organicNamesCache: { [key: string]: string } = {};
const materialNamesCache: { [key: string]: { nombre: string; precio: number } } = {};

// ============================================
// FUNCIÓN PARA OBTENER LOGO DE TIENDA
// ============================================

const getTiendaLogo = async (tiendaId: string): Promise<string | null> => {
  try {
    const token = localStorage.getItem("opticavision_token");
    const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
    const response = await fetch(`${API_URL}/configuracion/tienda/${tiendaId}/logo`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
        "Content-Type": "application/json",
      },
    });
    const data = await response.json();
    if (data.success && data.data?.logo) {
      return data.data.logo;
    }
    return null;
  } catch (error) {
    console.error("Error obteniendo logo de tienda:", error);
    return null;
  }
};

// ============================================
// COMPONENTE PRINCIPAL
// ============================================

const Sales = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedTienda, setSelectedTienda, tiendaLogo: logoTienda } = useStore();
  const isMobile = useIsMobile();
  const similares = useCrearClienteSinDuplicados();

  const adminStoreIds = user?.tiendaIds ?? (user?.tiendaId ? [user.tiendaId] : []);
  const isAdminMultiTienda = user?.role === "Administrador" && adminStoreIds.length > 1;

  const availableStores = useMemo(() => {
    if (isAdminMultiTienda) {
      return TIENDAS.filter((t) => adminStoreIds.includes(t.id));
    }
    return [];
  }, [isAdminMultiTienda, adminStoreIds]);

  const isStoreSelected =
    !isAdminMultiTienda ||
    (selectedTienda && selectedTienda !== "todas" && selectedTienda !== "");

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [isEditClientOpen, setIsEditClientOpen] = useState(false);
  const [isCreatingClient, setIsCreatingClient] = useState(false);
  const [isUpdatingClient, setIsUpdatingClient] = useState(false);
  const [clients, setClients] = useState<Client[]>([]);

  const [tipoLente, setTipoLente] = useState<TipoLente>("Lejos");

  const [lejosDerecho, setLejosDerecho] = useState<EyeMeasurement>({ ...emptyEye });
  const [lejosIzquierdo, setLejosIzquierdo] = useState<EyeMeasurement>({ ...emptyEye });
  const [cercaDerecho, setCercaDerecho] = useState<EyeMeasurement>({ ...emptyEye });
  const [cercaIzquierdo, setCercaIzquierdo] = useState<EyeMeasurement>({ ...emptyEye });
  const [dip, setDip] = useState("");
  const [add, setAdd] = useState("");

  const [soloCerca, setSoloCerca] = useState(false);
  const [notaMedida, setNotaMedida] = useState("");
  const [observacion, setObservacion] = useState("");
  const [pedirLente, setPedirLente] = useState(0);
  const [medidaIdActual, setMedidaIdActual] = useState<string | null>(null);

  const [materialLejosId, setMaterialLejosId] = useState("");
  const [frameLejosId, setFrameLejosId] = useState("");
  const [materialCercaId, setMaterialCercaId] = useState("");
  const [frameCercaId, setFrameCercaId] = useState("");

  const [frameLejosSearch, setFrameLejosSearch] = useState("");
  const [frameCercaSearch, setFrameCercaSearch] = useState("");

  const [lentesAdicionales, setLentesAdicionales] = useState<LenteAdicional[]>([]);
  // Intermedio: se calcula y se imprime cuando hay un lente Intermedio o Multifocal (con ADD).
  const intermedio = lentesAdicionales.some((l) => l.tipo === "Intermedio" || l.tipo === "Multifocal");
  const [productosAdicionales, setProductosAdicionales] = useState<ProductoAdicional[]>([]);

  const [mostrarLenteLejos, setMostrarLenteLejos] = useState(true);
  const [mostrarLenteCerca, setMostrarLenteCerca] = useState(true);

  const [accesoriosLejos, setAccesoriosLejos] = useState<AccesoriosLente>({
    franela: false,
    franelaId: "",
    estuche: false,
    estucheId: "",
  });

  const [accesoriosCerca, setAccesoriosCerca] = useState<AccesoriosLente>({
    franela: false,
    franelaId: "",
    estuche: false,
    estucheId: "",
  });

  const [descuento, setDescuento] = useState<string>("");
  const [motivoDescuento, setMotivoDescuento] = useState("");

  const [metodoPago, setMetodoPago] = useState<"Efectivo" | "QR" | "Mixto" | "">("");
  const [pagoEfectivo, setPagoEfectivo] = useState<string>("");
  const [pagoQR, setPagoQR] = useState<string>("");
  const [montoPagado, setMontoPagado] = useState<string>("");
  const [pagoACuenta, setPagoACuenta] = useState(false);

  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const { imprimirHojas, dialogo: dialogoHojas } = useImpresionPorHojas();
  const [ticketPorImprimir, setTicketPorImprimir] = useState<Ticket | null>(null);
  // Evita registrar la misma venta dos veces mientras se guarda.
  const [guardandoVenta, setGuardandoVenta] = useState(false);
  const guardandoVentaRef = useRef(false);
  const [showMeasurementsModal, setShowMeasurementsModal] = useState(false);

  // ============================================
  // ESTADO DE CAJA
  // ============================================
  const [cajaAbierta, setCajaAbierta] = useState<boolean>(true);
  const [cargandoEstadoCaja, setCargandoEstadoCaja] = useState<boolean>(false);

  useEffect(() => {
    const loadClients = async () => {
      try {
        const data = await getClients();
        setClients(data);
      } catch (error) {
        console.error("Error loading clients:", error);
      }
    };
    loadClients();
  }, []);

  // ============================================
  // CONSULTAR ESTADO DE CAJA AL CARGAR / CAMBIAR TIENDA
  // ============================================
  useEffect(() => {
    let cancelado = false;
    const cargarEstadoCaja = async () => {
      if (!selectedTienda || selectedTienda === "todas" || selectedTienda === "") {
        return;
      }
      setCargandoEstadoCaja(true);
      try {
        const caja = await getCashBox(selectedTienda);
        if (!cancelado) {
          setCajaAbierta(caja.estado === "abierta");
        }
      } catch (error) {
        console.error("Error consultando estado de caja:", error);
        if (!cancelado) {
          setCajaAbierta(false);
        }
      } finally {
        if (!cancelado) {
          setCargandoEstadoCaja(false);
        }
      }
    };
    cargarEstadoCaja();
    return () => {
      cancelado = true;
    };
  }, [selectedTienda]);

  const tieneMedidasLejos =
    lejosDerecho.esfera !== "" ||
    lejosDerecho.cilindro !== "" ||
    lejosDerecho.eje !== "" ||
    lejosDerecho.av !== "" ||
    lejosIzquierdo.esfera !== "" ||
    lejosIzquierdo.cilindro !== "" ||
    lejosIzquierdo.eje !== "" ||
    lejosIzquierdo.av !== "";

  // ============================================================
  // Cerca es válida si ADD > 0 o si la medida se toma solo de cerca.
  // ADD ya no es obligatorio: si está vacío, simplemente no hay cerca.
  // ============================================================
  const tieneMedidasCerca =
    (soloCerca || isAddPositive(add)) &&
    (cercaDerecho.esfera !== "" ||
      cercaDerecho.cilindro !== "" ||
      cercaDerecho.eje !== "" ||
      cercaDerecho.av !== "" ||
      cercaIzquierdo.esfera !== "" ||
      cercaIzquierdo.cilindro !== "" ||
      cercaIzquierdo.eje !== "" ||
      cercaIzquierdo.av !== "");

  // El intermedio se calcula con lejos + ADD/2: no aplica en solo cerca.
  const conIntermedio = intermedio && tieneMedidasCerca && !soloCerca;

  useEffect(() => {
    if (tieneMedidasLejos && !tieneMedidasCerca && tipoLente !== "Lejos") {
      setTipoLente("Lejos");
    } else if (!tieneMedidasLejos && tieneMedidasCerca && tipoLente !== "Cerca") {
      setTipoLente("Cerca");
    }
  }, [tieneMedidasLejos, tieneMedidasCerca]);

  // Los campos vacíos valen 0.
  const medidasCompletas = completarMedidas({ lejosDerecho, lejosIzquierdo, cercaDerecho, cercaIzquierdo, add, soloCerca });
  const medidasValidas = [
    ...(tieneMedidasLejos ? [medidasCompletas.lejosDerecho, medidasCompletas.lejosIzquierdo] : []),
    ...(tieneMedidasCerca ? [medidasCompletas.cercaDerecho, medidasCompletas.cercaIzquierdo] : []),
  ].every(isEyeMeasurementComplete);

  const resetMedidas = useCallback(() => {
    setLejosDerecho({ ...emptyEye });
    setLejosIzquierdo({ ...emptyEye });
    setCercaDerecho({ ...emptyEye });
    setCercaIzquierdo({ ...emptyEye });
    setDip("");
    setAdd("");
    setNotaMedida("");
    setSoloCerca(false);
    setMedidaIdActual(null);
  }, []);

  // Lo que se va escribiendo se guarda solo y se recupera si se sale sin guardar.
  const { iniciar: iniciarMedidas, descartar: descartarBorrador } = useBorradorMedidas(
    selectedClient?.id || null,
    { lejosDerecho, lejosIzquierdo, cercaDerecho, cercaIzquierdo, dip, add, nota: notaMedida, soloCerca, medidaId: medidaIdActual },
    (m) => {
      setLejosDerecho(m.lejosDerecho);
      setLejosIzquierdo(m.lejosIzquierdo);
      setCercaDerecho(m.cercaDerecho);
      setCercaIzquierdo(m.cercaIzquierdo);
      setDip(m.dip);
      setAdd(m.add);
      setNotaMedida(m.nota);
      setSoloCerca(m.soloCerca);
      setMedidaIdActual(m.medidaId);
    }
  );

  useEffect(() => {
    if (!selectedClient) {
      resetMedidas();
      return;
    }
    let cancelado = false;
    const loadMeasurements = async () => {
      const medidas = await getClientMeasurements(selectedClient.id);
      if (cancelado) return; // se eligió otro cliente mientras cargaba
      const recuperado = iniciarMedidas(selectedClient.id, medidas);
      if (recuperado) {
        toast({ title: "Medidas recuperadas", description: "Se recuperó lo que estabas llenando para este cliente" });
      } else if (medidas) {
        toast({ title: "Medidas cargadas", description: "Se cargaron las medidas más recientes del cliente" });
      }
    };
    void loadMeasurements();
    return () => { cancelado = true; };
  }, [selectedClient?.id, resetMedidas, iniciarMedidas, toast]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLoadMedidaFromHistory = useCallback((medida: MedidaGuardada) => {
    setLejosDerecho(medida.lejosDerecho);
    setLejosIzquierdo(medida.lejosIzquierdo);
    setCercaDerecho(medida.cercaDerecho);
    setCercaIzquierdo(medida.cercaIzquierdo);
    setDip(medida.dip);
    setAdd(medida.add);
    setNotaMedida(medida.nota || "");
    setSoloCerca(esSoloCerca(medida));
    setMedidaIdActual(medida.id);
  }, []);

  // ✅ Filtrado estricto usando helper compartido desde MedidasOftalmicas
  const filteredClients = useMemo(
    () => filterClientsStrict(clients, searchTerm),
    [clients, searchTerm]
  );

  const handleCreateClient = async (data: any) => {
    setIsCreatingClient(true);
    try {
      const fullPhone = `${data.countryCode} ${data.celular}`;

      const clientData = {
        nombre: data.nombre.trim(),
        apellidos: data.apellidos.trim(),
        carnet: data.carnet.trim(),
        celular: fullPhone,
        fecha_nacimiento: data.fechaNacimiento || null,
        tipoClienteId: data.tipoClienteId || null,
        zonaClienteId: data.zonaClienteId || null,
      };

      const r = await similares.guardar(clientData);
      if (!r) return;
      setClients((prev) => ponerCliente(prev, r.cliente));
      setSelectedClient(r.cliente);
      setIsNewClientOpen(false);
      toast({ title: mensajeCliente(r) });
    } catch (error) {
      toast({
        title: "Error",
        description: "Error al crear el cliente",
        variant: "destructive",
      });
    } finally {
      setIsCreatingClient(false);
    }
  };

  const handleUpdateClient = async (data: ClientFormData) => {
    if (!selectedClient) return;

    setIsUpdatingClient(true);
    try {
      const fullPhone = `${data.countryCode} ${data.celular}`;

      const updatedData = {
        nombre: data.nombre.trim(),
        apellidos: data.apellidos.trim(),
        carnet: data.carnet.trim(),
        celular: fullPhone,
        fecha_nacimiento: data.fechaNacimiento || null,
        tipoClienteId: data.tipoClienteId || null,
        zonaClienteId: data.zonaClienteId || null,
      };

      const updatedClient = await updateClient(selectedClient.id, updatedData as any);

      setClients((prev) => prev.map((c) => (c.id === updatedClient.id ? updatedClient : c)));
      setSelectedClient(updatedClient);
      setIsEditClientOpen(false);
      toast({
        title: "Cliente actualizado",
        description: `${updatedClient.nombre} ${updatedClient.apellidos}`,
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Error al actualizar el cliente",
        variant: "destructive",
      });
    } finally {
      setIsUpdatingClient(false);
    }
  };

  const handleRemoveProducto = (id: string) => {
    const lenteAdicionalIndex = lentesAdicionales.findIndex((l) => l.id === id);
    if (lenteAdicionalIndex !== -1) {
      setLentesAdicionales((prev) => prev.filter((l) => l.id !== id));
      return;
    }
    setProductosAdicionales((prev) => prev.filter((prod) => prod.id !== id));
  };

  const handleAccesoriosChange = (tipo: "lejos" | "cerca", accesorios: AccesoriosLente) => {
    if (tipo === "lejos") {
      setAccesoriosLejos(accesorios);
    } else {
      setAccesoriosCerca(accesorios);
    }
  };

  const subtotalLentes = lentesAdicionales.reduce((sum, lente) => {
    return sum + (lente.precioTotal || 0);
  }, 0);

  const subtotalProductos = productosAdicionales.reduce(
    (sum, prod) => sum + prod.precio * (prod.cantidad || 1),
    0
  );
  const subtotal = subtotalLentes + subtotalProductos;

  const descuentoNum = parseFloat(descuento) || 0;
  const total = Math.max(0, subtotal - descuentoNum);

  const pagoEfectivoNum = pagoEfectivo === "" ? 0 : parseFloat(pagoEfectivo) || 0;
  const pagoQRNum = pagoQR === "" ? 0 : parseFloat(pagoQR) || 0;
  const montoPagadoNum = parseFloat(montoPagado) || 0;
  const saldo = Math.max(0, total - montoPagadoNum);

  useEffect(() => {
    if (metodoPago === "Efectivo") {
      if (montoPagadoNum > 0) {
        setPagoEfectivo(montoPagado);
        setPagoQR("0");
      }
    } else if (metodoPago === "QR") {
      if (montoPagadoNum > 0) {
        setPagoQR(montoPagado);
        setPagoEfectivo("0");
      }
    }
  }, [metodoPago]);

  useEffect(() => {
    if (metodoPago === "Efectivo" && montoPagadoNum > 0) {
      setPagoEfectivo(montoPagado);
    } else if (metodoPago === "QR" && montoPagadoNum > 0) {
      setPagoQR(montoPagado);
    }
    // Mixto: los campos quedan vacíos; al llenar uno, el otro se completa.
  }, [montoPagado, metodoPago]);

  useEffect(() => {
    if (metodoPago === "Mixto") {
      const totalPagado = pagoEfectivoNum + pagoQRNum;
      if (totalPagado > 0) {
        if (Math.abs(totalPagado - montoPagadoNum) > 0.01) {
          setMontoPagado(totalPagado.toString());
        }
      }
    }
  }, [pagoEfectivoNum, pagoQRNum, metodoPago]);

  const handlePagoEfectivoChange = (value: string) => {
    if (metodoPago === "Mixto" && total > 0) {
      setPagoEfectivo(value);
    }
  };

  const handlePagoQRChange = (value: string) => {
    if (metodoPago === "Mixto" && total > 0) {
      setPagoQR(value);
    }
  };

  const handleMontoPagadoChange = (value: string) => {
    if (total > 0) {
      if (value === "" || /^\d+$/.test(value)) {
        const nuevoMonto = parseFloat(value) || 0;
        if (nuevoMonto <= total) {
          setMontoPagado(value);
        }
      }
    }
  };

  const handleConfirmSave = () => {
    if (guardandoVentaRef.current) return;
    if (!isStoreSelected) {
      toast({
        title: "Error",
        description: "Debes seleccionar una tienda antes de realizar una venta",
        variant: "destructive",
      });
      return;
    }

    // ============================================
    // VALIDACIÓN: caja cerrada
    // ============================================
    if (!cajaAbierta) {
      toast({
        title: "Caja cerrada",
        description: "Debes abrir la caja para poder registrar una venta",
        variant: "destructive",
      });
      return;
    }

    if (lentesAdicionales.length === 0 && productosAdicionales.length === 0) {
      toast({
        title: "Error",
        description: "Agregue al menos un producto",
        variant: "destructive",
      });
      return;
    }

    if (lentesAdicionales.length > 0) {
      if (!medidasValidas) {
        toast({
          title: "Error",
          description: "Complete todas las medidas ingresadas correctamente",
          variant: "destructive",
        });
        return;
      }

      for (const lente of lentesAdicionales) {
        // Las medidas pueden haber cambiado después de agregar el lente.
        const requiereLejos = lente.tipo !== "Cerca";
        const requiereCerca = lente.tipo !== "Lejos";
        if ((requiereLejos && !tieneMedidasLejos) || (requiereCerca && !tieneMedidasCerca)) {
          toast({
            title: "Error",
            description: `El lente ${lente.tipo} requiere medidas de ${requiereLejos && requiereCerca ? "lejos y cerca" : lente.tipo.toLowerCase()}`,
            variant: "destructive",
          });
          return;
        }
        const falta = faltaEnLente(lente);
        if (falta) {
          toast({
            title: "Error",
            description: falta === "Montura"
              ? `El lente ${lente.tipo} es solo montura: seleccione la montura`
              : `El lente no tiene material del orgánico seleccionado`,
            variant: "destructive",
          });
          return;
        }
      }
    }

    if (descuentoNum > 0 && !motivoDescuento) {
      toast({
        title: "Error",
        description: "Ingrese el motivo del descuento",
        variant: "destructive",
      });
      return;
    }

    if (!metodoPago) {
      toast({
        title: "Método de pago requerido",
        description: "Selecciona Efectivo, QR o Mixto antes de confirmar la venta",
        variant: "destructive",
      });
      return;
    }

    if (subtotal > 0 && montoPagadoNum === 0) {
      toast({
        title: "Error",
        description: "Ingrese el monto que paga el cliente",
        variant: "destructive",
      });
      return;
    }

    if (lentesAdicionales.length === 0 && saldo > 0 && !selectedClient) {
      toast({
        title: "Falta el cliente",
        description: "Seleccione el cliente: el saldo queda pendiente a su nombre",
        variant: "destructive",
      });
      return;
    }

    if (metodoPago === "Mixto" && subtotal > 0) {
      if (pagoEfectivoNum === 0 || pagoQRNum === 0) {
        toast({
          title: "Error",
          description: "En pago mixto, ambos montos deben ser mayores a 0",
          variant: "destructive",
        });
        return;
      }
      if (Math.abs(pagoEfectivoNum + pagoQRNum - montoPagadoNum) > 0.01) {
        toast({
          title: "Error",
          description: "La suma de los pagos debe ser igual al monto pagado",
          variant: "destructive",
        });
        return;
      }
    }

    setShowConfirmDialog(true);
  };

  /** Laboratorio + orden del cliente (o nota de venta x2) en un solo envío. En celular se descarga. */
  const imprimirTicket = (ticket: Ticket) => {
    try {
      // En celular se descarga un solo PDF; en la computadora, cada hoja se imprime aparte.
      if (isMobile) descargar(pdfVenta(ticket), ticket.codigo);
      else imprimirHojas(hojasVenta(ticket));
    } catch (error) {
      console.error("Error al imprimir:", error);
      toast({ title: "Error", description: "No se pudo generar la impresión", variant: "destructive" });
    }
  };

  const handleSave = async () => {
    if (guardandoVentaRef.current) return;
    guardandoVentaRef.current = true;
    setGuardandoVenta(true);
    try {
      await registrarLaVenta();
    } finally {
      guardandoVentaRef.current = false;
      setGuardandoVenta(false);
    }
  };

  const registrarLaVenta = async () => {
    const tiendaNombre = TIENDAS.find((t) => t.id === selectedTienda)?.nombre || "Tienda";

    const todosLosLentesParaImprimir: any[] = [];

    for (const lente of lentesAdicionales) {
      // ✅ LEER NOMBRES DIRECTAMENTE DEL OBJETO lente (ya los guarda SalesProducts)
      const materialNombre = lente.soloMontura ? "" : lente.materialNombre || "Sin material";
      const frameNombre = lente.frameNombre || "";
      const franelaNombre = lente.accesorios?.franelaNombre || "";
      const estucheNombre = lente.accesorios?.estucheNombre || "";

      todosLosLentesParaImprimir.push({
        tipo: lente.tipo,
        materialId: lente.materialId || "",
        frameId: lente.frameId || "",
        soloMontura: !!lente.soloMontura,
        precioTotal: lente.precioTotal || 0,
        gradoCalculado: lente.gradoCalculado,
        rangoSeleccionado: lente.rangoSeleccionado,

        materialNombre: materialNombre,
        frameNombre: frameNombre,
        frameCodigo: "",
        franelaNombre: franelaNombre,
        estucheNombre: estucheNombre,
      });
    }

    const productosParaImprimir = productosAdicionales.map((p) => ({
      id: p.productId,
      nombre: p.nombre,
      precio: p.precio,
      cantidad: p.cantidad || 1,
    }));

    // ADD vacío → "0" al backend (opcional)
    const addParaBackend = getAddValue(add).toString();

    const ventaBackend: VentaData = {
      codigoVenta: "",
      clientId: selectedClient?.id || "",
      clientName: selectedClient
        ? `${selectedClient.nombre} ${selectedClient.apellidos}`
        : "Cliente sin registrar",
      fechaVenta: new Date().toISOString(),
      sistemaLente: tipoLente || "No especificado",
      materialId: lentesAdicionales[0]?.materialId || "",
      materialName:
        todosLosLentesParaImprimir.length > 0
          ? todosLosLentesParaImprimir.map((l) => l.materialId).join(", ")
          : "Sin lentes",
      frameId: lentesAdicionales[0]?.frameId || "",
      frameName:
        todosLosLentesParaImprimir.length > 0
          ? todosLosLentesParaImprimir.map((l) => l.frameId || "Sin montura").join(", ")
          : "Sin montura",
      accesorios: {
        franela: todosLosLentesParaImprimir.some((l) => l.franela) ? "Con franela" : "",
        estuche: todosLosLentesParaImprimir.some((l) => l.estuche) ? "Con estuche" : "",
      },
      total: total,
      montoPagado: montoPagadoNum,
      subtotal: subtotal,
      descuento: descuentoNum,
      motivoDescuento: motivoDescuento,
      tiendaId: selectedTienda || "",
      tiendaNombre: tiendaNombre,
      registradoPor: user?.name || "Usuario",
      medidas: {
        lejosDerecho: medidasCompletas.lejosDerecho,
        lejosIzquierdo: medidasCompletas.lejosIzquierdo,
        cercaDerecho: medidasCompletas.cercaDerecho,
        cercaIzquierdo: medidasCompletas.cercaIzquierdo,
        dip,
        add: addParaBackend,
        nota: notaMedida,
        medidaId: medidaIdActual,
      },
      lentes: todosLosLentesParaImprimir,
      productos: productosParaImprimir,
      metodoPago: metodoPago as "Efectivo" | "QR" | "Mixto",
      pagoEfectivo: pagoEfectivoNum,
      pagoQR: pagoQRNum,
      pagoACuenta: lentesAdicionales.length === 0 && pagoACuenta,
      intermedio: conIntermedio,
      observacion: lentesAdicionales.length === 0 ? observacion.trim() : "",
    };

    try {
      const result = await registerSale(ventaBackend);
      const codigoVentaReal = result.codigoVenta;

      toast({
        title: "Venta Registrada",
        description: `Venta ${codigoVentaReal} realizada en ${tiendaNombre}`,
        duration: 3000,
      });

      setShowConfirmDialog(false);

      const clienteCelularParaDocumento = selectedClient?.celular || "";

      const clienteParaDocumento = selectedClient
        ? `${selectedClient.nombre} ${selectedClient.apellidos}`
        : "Cliente sin registrar";

      const medidasParaDocumento = {
        lejosDerecho: { ...medidasCompletas.lejosDerecho },
        lejosIzquierdo: { ...medidasCompletas.lejosIzquierdo },
        cercaDerecho: { ...medidasCompletas.cercaDerecho },
        cercaIzquierdo: { ...medidasCompletas.cercaIzquierdo },
        dip,
        add: addParaBackend,
      };

      if (selectedClient) descartarBorrador(selectedClient.id);
      setSelectedClient(null);
      setSearchTerm("");
      resetMedidas();
      setMaterialLejosId("");
      setFrameLejosId("");
      setMaterialCercaId("");
      setFrameCercaId("");
      setLentesAdicionales([]);
      setProductosAdicionales([]);
      setObservacion("");
      setDescuento("");
      setMotivoDescuento("");
      setTipoLente("Lejos");
      setMetodoPago("");
      setPagoEfectivo("");
      setPagoQR("");
      setMontoPagado("");
      setPagoACuenta(false);
      setMostrarLenteLejos(true);
      setMostrarLenteCerca(true);
      setAccesoriosLejos({ franela: false, franelaId: "", estuche: false, estucheId: "" });
      setAccesoriosCerca({ franela: false, franelaId: "", estuche: false, estucheId: "" });

      // El logo ya está cargado (y preparado para la térmica) desde que se eligió la tienda.
      const tiendaLogo = logoTienda;

      const r = result as typeof result & { tiendaCelular?: string | null; tiendaTelefonoFijo?: string | null; intermedio?: boolean };
      const ticket: Ticket = {
        codigo: codigoVentaReal,
        fecha: new Date().toISOString(),
        cliente: clienteParaDocumento,
        clienteTelefono: clienteCelularParaDocumento,
        tiendaNombre,
        tiendaCelular: r.tiendaCelular || "",
        tiendaFijo: r.tiendaTelefonoFijo || "",
        tiendaLogo: logoComoDataUrl(tiendaLogo),
        medidas: todosLosLentesParaImprimir.length > 0 ? medidasParaDocumento : null,
        intermedio: !!r.intermedio,
        lentes: todosLosLentesParaImprimir.map((l) => ({
          tipo: l.tipo || "Lejos",
          organico: l.materialNombre || "",
          montura: l.frameNombre || "",
        })),
        productos: productosParaImprimir.map((p) => ({ nombre: p.nombre, cantidad: p.cantidad, total: p.precio * p.cantidad })),
        subtotal,
        descuento: descuentoNum,
        total,
        pagado: montoPagadoNum,
        observacion: ventaBackend.observacion,
        usuario: user?.name || "",
      };

      // Se pregunta si se imprime (a veces no hace falta).
      setTicketPorImprimir(ticket);
    } catch (error: any) {
      console.error("Error registering sale:", error);
      toast({
        title: "Error",
        description: error.message || "No se pudo registrar la venta",
        variant: "destructive",
      });
    }
  };
  if (isAdminMultiTienda && !isStoreSelected) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="pt-6 text-center">
            <div className="w-16 h-16 rounded-full bg-yellow-500/10 flex items-center justify-center mx-auto mb-4">
              <Store className="w-8 h-8 text-yellow-500" />
            </div>
            <h2 className="text-xl font-semibold mb-2">Selecciona una Tienda</h2>
            <p className="text-muted-foreground text-sm mb-6">
              Para realizar una venta, primero debes seleccionar la tienda en la que estás
              trabajando. Usa el selector de tienda en la barra superior.
            </p>
            <div className="bg-muted/30 rounded-lg p-4">
              <p className="text-sm font-medium mb-2">Tus tiendas disponibles:</p>
              <div className="flex flex-wrap gap-2 justify-center">
                {availableStores.map((store) => (
                  <Badge key={store.id} variant="outline" className="px-3 py-1">
                    <Store className="w-3 h-3 mr-1" />
                    {store.nombre}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <div className="container mx-auto px-4 py-6 lg:py-8 max-w-7xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
              Nueva Venta / Receta
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Complete los datos para registrar una nueva venta
              {isAdminMultiTienda && selectedTienda && (
                <span className="ml-2 inline-flex items-center gap-1 text-primary">
                  <Store className="w-3 h-3" />
                  {TIENDAS.find((t) => t.id === selectedTienda)?.nombre}
                </span>
              )}
            </p>
          </div>
        </div>

        <GuiaVenta />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card className="border shadow-sm overflow-hidden">
              <CardHeader className="py-3 px-4 bg-gradient-to-r from-primary/5 to-transparent border-b">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <User className="w-4 h-4 text-primary" />
                  Cliente
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-4">
                <div className="flex flex-col lg:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Buscar por nombre, carnet o teléfono..."
                      className="pl-10 h-11"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => setIsNewClientOpen(true)}
                    className="h-11 gap-2"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Nuevo</span>
                  </Button>
                </div>

                {searchTerm && filteredClients.length > 0 && (
                  <div className="space-y-1 max-h-60 overflow-auto rounded-lg border border-border">
                    {filteredClients.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => {
                          setSelectedClient(c);
                          setSearchTerm("");
                        }}
                        className="w-full text-left p-3 hover:bg-muted/50 transition-colors flex justify-between items-center border-b last:border-b-0"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">
                            {c.nombre} {c.apellidos}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            CI: {c.carnet} · Cel: {c.celular}
                          </p>
                        </div>
                        <Check className="w-4 h-4 text-muted-foreground flex-shrink-0 ml-2" />
                      </button>
                    ))}
                  </div>
                )}

                {searchTerm && filteredClients.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No se encontraron clientes
                  </p>
                )}

                {selectedClient && (
                  <div className="bg-primary/10 rounded-lg p-3 flex justify-between items-center border border-primary/20 flex-wrap gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">
                        {selectedClient.nombre} {selectedClient.apellidos}
                      </p>
                      <p className="text-xs text-muted-foreground">CI: {selectedClient.carnet}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setIsEditClientOpen(true)}
                      >
                        Editar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedClient(null)}
                      >
                        Cambiar
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <SalesProducts
              tieneMedidasLejos={tieneMedidasLejos}
              tieneMedidasCerca={tieneMedidasCerca}
              tipoLentePrincipal={tipoLente}
              setTipoLentePrincipal={setTipoLente}
              materialLejosId={materialLejosId}
              setMaterialLejosId={setMaterialLejosId}
              frameLejosId={frameLejosId}
              setFrameLejosId={setFrameLejosId}
              materialCercaId={materialCercaId}
              setMaterialCercaId={setMaterialCercaId}
              frameCercaId={frameCercaId}
              setFrameCercaId={setFrameCercaId}
              frameLejosSearch={frameLejosSearch}
              setFrameLejosSearch={setFrameLejosSearch}
              frameCercaSearch={frameCercaSearch}
              setFrameCercaSearch={setFrameCercaSearch}
              filteredFramesLejos={[]}
              filteredFramesCerca={[]}
              selectedFrameLejos={undefined}
              selectedFrameCerca={undefined}
              lentesAdicionales={lentesAdicionales}
              setLentesAdicionales={setLentesAdicionales}
              productosAdicionales={productosAdicionales}
              setProductosAdicionales={setProductosAdicionales}
              mostrarLenteLejos={mostrarLenteLejos}
              mostrarLenteCerca={mostrarLenteCerca}
              setMostrarLenteLejos={setMostrarLenteLejos}
              setMostrarLenteCerca={setMostrarLenteCerca}
              accesoriosLejos={accesoriosLejos}
              setAccesoriosLejos={setAccesoriosLejos}
              accesoriosCerca={accesoriosCerca}
              setAccesoriosCerca={setAccesoriosCerca}
              onAccesoriosChange={handleAccesoriosChange}
              tiendaId={selectedTienda || ""}
              lejosDerecho={lejosDerecho}
              lejosIzquierdo={lejosIzquierdo}
              cercaDerecho={cercaDerecho}
              cercaIzquierdo={cercaIzquierdo}
              add={add}
              observacion={observacion}
              setObservacion={setObservacion}
              seccion="directa"
            />

            <MedidasOftalmicas
              lejosDerecho={lejosDerecho}
              setLejosDerecho={setLejosDerecho}
              lejosIzquierdo={lejosIzquierdo}
              setLejosIzquierdo={setLejosIzquierdo}
              cercaDerecho={cercaDerecho}
              setCercaDerecho={setCercaDerecho}
              cercaIzquierdo={cercaIzquierdo}
              setCercaIzquierdo={setCercaIzquierdo}
              dip={dip}
              setDip={setDip}
              add={add}
              setAdd={setAdd}
              tieneMedidasLejos={tieneMedidasLejos}
              tieneMedidasCerca={tieneMedidasCerca}
              showMeasurementsModal={showMeasurementsModal}
              setShowMeasurementsModal={setShowMeasurementsModal}
              clientId={selectedClient?.id || null}
              nota={notaMedida}
              setNota={setNotaMedida}
              soloCerca={soloCerca}
              setSoloCerca={setSoloCerca}
              medidaIdActual={medidaIdActual}
              setMedidaIdActual={setMedidaIdActual}
              onLoadMedida={handleLoadMedidaFromHistory}
              intermedio={conIntermedio}
              onAgregarLente={() => setPedirLente((n) => n + 1)}
            >
              <SalesProducts
                tieneMedidasLejos={tieneMedidasLejos}
                tieneMedidasCerca={tieneMedidasCerca}
                tipoLentePrincipal={tipoLente}
                setTipoLentePrincipal={setTipoLente}
                materialLejosId={materialLejosId}
                setMaterialLejosId={setMaterialLejosId}
                frameLejosId={frameLejosId}
                setFrameLejosId={setFrameLejosId}
                materialCercaId={materialCercaId}
                setMaterialCercaId={setMaterialCercaId}
                frameCercaId={frameCercaId}
                setFrameCercaId={setFrameCercaId}
                frameLejosSearch={frameLejosSearch}
                setFrameLejosSearch={setFrameLejosSearch}
                frameCercaSearch={frameCercaSearch}
                setFrameCercaSearch={setFrameCercaSearch}
                filteredFramesLejos={[]}
                filteredFramesCerca={[]}
                selectedFrameLejos={undefined}
                selectedFrameCerca={undefined}
                lentesAdicionales={lentesAdicionales}
                setLentesAdicionales={setLentesAdicionales}
                productosAdicionales={productosAdicionales}
                setProductosAdicionales={setProductosAdicionales}
                mostrarLenteLejos={mostrarLenteLejos}
                mostrarLenteCerca={mostrarLenteCerca}
                setMostrarLenteLejos={setMostrarLenteLejos}
                setMostrarLenteCerca={setMostrarLenteCerca}
                accesoriosLejos={accesoriosLejos}
                setAccesoriosLejos={setAccesoriosLejos}
                accesoriosCerca={accesoriosCerca}
                setAccesoriosCerca={setAccesoriosCerca}
                onAccesoriosChange={handleAccesoriosChange}
                tiendaId={selectedTienda || ""}
                lejosDerecho={lejosDerecho}
                lejosIzquierdo={lejosIzquierdo}
                cercaDerecho={cercaDerecho}
                cercaIzquierdo={cercaIzquierdo}
                add={add}
                observacion={observacion}
                setObservacion={setObservacion}
                pedirLente={pedirLente}
                seccion="lentes"
                intermedio={conIntermedio}
              />
            </MedidasOftalmicas>



            {/* En celular la tabla de medidas es otra: los lentes van debajo. */}
            <div className="lg:hidden">
              <SalesProducts
              tieneMedidasLejos={tieneMedidasLejos}
              tieneMedidasCerca={tieneMedidasCerca}
              tipoLentePrincipal={tipoLente}
              setTipoLentePrincipal={setTipoLente}
              materialLejosId={materialLejosId}
              setMaterialLejosId={setMaterialLejosId}
              frameLejosId={frameLejosId}
              setFrameLejosId={setFrameLejosId}
              materialCercaId={materialCercaId}
              setMaterialCercaId={setMaterialCercaId}
              frameCercaId={frameCercaId}
              setFrameCercaId={setFrameCercaId}
              frameLejosSearch={frameLejosSearch}
              setFrameLejosSearch={setFrameLejosSearch}
              frameCercaSearch={frameCercaSearch}
              setFrameCercaSearch={setFrameCercaSearch}
              filteredFramesLejos={[]}
              filteredFramesCerca={[]}
              selectedFrameLejos={undefined}
              selectedFrameCerca={undefined}
              lentesAdicionales={lentesAdicionales}
              setLentesAdicionales={setLentesAdicionales}
              productosAdicionales={productosAdicionales}
              setProductosAdicionales={setProductosAdicionales}
              mostrarLenteLejos={mostrarLenteLejos}
              mostrarLenteCerca={mostrarLenteCerca}
              setMostrarLenteLejos={setMostrarLenteLejos}
              setMostrarLenteCerca={setMostrarLenteCerca}
              accesoriosLejos={accesoriosLejos}
              setAccesoriosLejos={setAccesoriosLejos}
              accesoriosCerca={accesoriosCerca}
              setAccesoriosCerca={setAccesoriosCerca}
              onAccesoriosChange={handleAccesoriosChange}
              tiendaId={selectedTienda || ""}
              lejosDerecho={lejosDerecho}
              lejosIzquierdo={lejosIzquierdo}
              cercaDerecho={cercaDerecho}
              cercaIzquierdo={cercaIzquierdo}
              add={add}
              observacion={observacion}
              setObservacion={setObservacion}
                seccion="lentes"
                intermedio={conIntermedio}
              />
            </div>

          </div>

          {/* El resumen queda visible mientras se baja por la venta. */}
          <div className="lg:sticky lg:top-16 lg:self-start">
            <ResumenSales
              selectedClient={selectedClient}
              tipoLente={tipoLente}
              tieneMedidasLejos={tieneMedidasLejos}
              tieneMedidasCerca={tieneMedidasCerca}
              lentesPrincipales={lentesAdicionales.map((l) => ({
                ...l,
                esPrincipal: true,
                precioTotal: l.precioTotal || 0,
              }))}
              lentesAdicionales={lentesAdicionales}
              productosAdicionales={productosAdicionales}
              descuento={descuento}
              setDescuento={setDescuento}
              descuentoNum={descuentoNum}
              motivoDescuento={motivoDescuento}
              setMotivoDescuento={setMotivoDescuento}
              subtotal={subtotal}
              total={total}
              metodoPago={metodoPago}
              setMetodoPago={setMetodoPago}
              pagoEfectivo={pagoEfectivo}
              setPagoEfectivo={setPagoEfectivo}
              pagoQR={pagoQR}
              setPagoQR={setPagoQR}
              pagoEfectivoNum={pagoEfectivoNum}
              pagoQRNum={pagoQRNum}
              montoPagado={montoPagado}
              setMontoPagado={setMontoPagado}
              montoPagadoNum={montoPagadoNum}
              saldo={saldo}
              handleMontoPagadoChange={handleMontoPagadoChange}
              handlePagoEfectivoChange={handlePagoEfectivoChange}
              handlePagoQRChange={handlePagoQRChange}
              handleConfirmSave={handleConfirmSave}
              medidasValidas={medidasValidas}
              materialLejosId={materialLejosId}
              materialCercaId={materialCercaId}
              onRemoveProducto={handleRemoveProducto}
              mostrarLenteLejos={mostrarLenteLejos}
              mostrarLenteCerca={mostrarLenteCerca}
              accesoriosLejos={accesoriosLejos}
              accesoriosCerca={accesoriosCerca}
              cajaAbierta={cajaAbierta}
              pagoACuenta={pagoACuenta}
              setPagoACuenta={setPagoACuenta}
            />
          </div>
        </div>
      </div>

      {similares.dialogo}
      <ClientForm
        open={isNewClientOpen}
        onOpenChange={setIsNewClientOpen}
        onSave={handleCreateClient}
        onCancel={() => {
          setIsNewClientOpen(false);
          toast({
            title: "Registro cancelado",
            description: "Se canceló el registro del cliente",
          });
        }}
        isSubmitting={isCreatingClient}
      />

      <ClientForm
        open={isEditClientOpen}
        onOpenChange={setIsEditClientOpen}
        onSave={handleUpdateClient}
        onCancel={() => {
          setIsEditClientOpen(false);
          toast({
            title: "Edición cancelada",
            description: "Se canceló la edición del cliente",
          });
        }}
        initialData={
          selectedClient
            ? ({
                nombre: selectedClient.nombre || "",
                apellidos: selectedClient.apellidos || "",
                carnet: selectedClient.carnet || "",
                countryCode: selectedClient.celular?.split(" ")[0] || "+591",
                celular: selectedClient.celular?.split(" ").slice(1).join(" ") || "",
                fechaNacimiento: selectedClient.fecha_nacimiento || "",
                tipoCliente: selectedClient.tipo_cliente || "",
                tipoClienteId: selectedClient.tipo_cliente_id || null,
                zonaCliente: selectedClient.zona_cliente || "",
                zonaClienteId: selectedClient.zona_cliente_id || null,
              } as ClientFormData)
            : null
        }
        isSubmitting={isUpdatingClient}
        title="Editar Cliente"
        description="Modifica los datos del cliente"
      />

      <AlertDialog open={showConfirmDialog} onOpenChange={(abierto) => { if (!guardandoVentaRef.current) setShowConfirmDialog(abierto); }}>
        <AlertDialogContent className="max-w-[95vw] lg:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-base lg:text-lg">
              <AlertCircle className="w-5 h-5 text-yellow-500 flex-shrink-0" />
              Confirmar Venta
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-4 mt-4">
                <p className="font-medium text-sm lg:text-base">
                  ¿Estás seguro de registrar esta venta?
                </p>

                <div className="bg-muted/50 p-4 rounded-lg space-y-3 text-sm">
                  {selectedClient && (
                    <p className="break-words">
                      <span className="font-medium">Cliente:</span>{" "}
                      {selectedClient.nombre} {selectedClient.apellidos}
                    </p>
                  )}

                  {isAdminMultiTienda && selectedTienda && (
                    <p>
                      <span className="font-medium">Tienda:</span>{" "}
                      {TIENDAS.find((t) => t.id === selectedTienda)?.nombre}
                    </p>
                  )}

                  {lentesAdicionales.length > 0 && (
                    <p>
                      <span className="font-medium">Lentes:</span> {lentesAdicionales.length}
                    </p>
                  )}

                  {productosAdicionales.length > 0 && (
                    <p>
                      <span className="font-medium">Productos:</span>{" "}
                      {productosAdicionales.length}
                    </p>
                  )}

                  {descuentoNum > 0 && (
                    <p>
                      <span className="font-medium">Descuento:</span> Bs.{" "}
                      {descuentoNum.toFixed(2)} ({motivoDescuento || "Sin motivo"})
                    </p>
                  )}

                  <Separator />

                  <p className="flex justify-between">
                    <span className="font-medium">Total a pagar:</span>{" "}
                    <span className="text-primary font-bold text-lg">
                      Bs. {total.toFixed(2)}
                    </span>
                  </p>

                  {subtotal > 0 && (
                    <>
                      <div className="flex justify-between">
                        <span className="font-medium">Monto pagado:</span>{" "}
                        <span className="font-semibold text-green-600">
                          Bs. {montoPagadoNum.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-medium">Saldo pendiente:</span>{" "}
                        <span
                          className={`font-semibold ${
                            saldo > 0 ? "text-yellow-600" : "text-green-600"
                          }`}
                        >
                          Bs. {saldo.toFixed(2)}
                        </span>
                      </div>
                      <div>
                        <span className="font-medium">Método de pago:</span>{" "}
                        <Badge variant="outline">
                          {metodoPago === "Mixto"
                            ? `Mixto (Ef: Bs. ${pagoEfectivoNum.toFixed(
                                2
                              )}, QR: Bs. ${pagoQRNum.toFixed(2)})`
                            : metodoPago}
                        </Badge>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col lg:flex-row gap-2">
            <AlertDialogCancel className="w-full lg:w-auto" disabled={guardandoVenta}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); void handleSave(); }}
              disabled={guardandoVenta}
              className="w-full lg:w-auto bg-primary text-primary-foreground hover:bg-primary/90 gap-2"
            >
              {guardandoVenta ? (
                <>
                  <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
                  Registrando...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Confirmar Venta
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Venta registrada: ¿imprimir? */}
      <AlertDialog open={!!ticketPorImprimir} onOpenChange={(abierto) => { if (!abierto) setTicketPorImprimir(null); }}>
        <AlertDialogContent className="sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Check className="w-5 h-5 text-green-600" /> Venta {ticketPorImprimir?.codigo} registrada
            </AlertDialogTitle>
            <AlertDialogDescription>
              {ticketPorImprimir && ticketPorImprimir.lentes.length > 0
                ? "¿Imprimir el laboratorio y la orden del cliente?"
                : "¿Imprimir la nota de venta?"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>No imprimir</AlertDialogCancel>
            <AlertDialogAction
              autoFocus
              onClick={() => { const t = ticketPorImprimir; setTicketPorImprimir(null); if (t) imprimirTicket(t); }}
            >
              Imprimir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {dialogoHojas}
    </div>
  );
};

export default Sales;