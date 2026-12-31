// src/pages/TomarMedidas.tsx
import { mensajeCliente, ponerCliente, useCrearClienteSinDuplicados } from "@/components/ClientesSimilares";
import { useState, useEffect, useCallback, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search, UserPlus, Check, User, Loader2, Store } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/AuthContext";
import { useStore, TIENDAS } from "@/context/StoreContext";
import ClientForm, { ClientFormData } from "./ClientForm";
import { completarMedidas, esSoloCerca } from "@/lib/medidas";
import { useBorradorMedidas } from "@/hooks/useBorradorMedidas";

// ============================================
// IMPORTACIÓN TODO DESDE MedidasOftalmicas
// (incluye helpers de búsqueda estricta compartidos)
// ============================================

import {
  MedidasOftalmicas,
  // Tipos
  Client,
  EyeMeasurement,
  MedidasOftalmicasData,
  MedidaGuardada,
  // Utilidades ópticas
  emptyEye,
  formatOpticalValue,
  isEyeMeasurementComplete,
  // Utilidades de búsqueda estricta (compartidas con Sales.tsx y Clients.tsx)
  filterClientsStrict,
  // APIs de Clientes
  searchClients,
  getClientById,
  createClient,
  updateClient,
  deleteClient,
  // APIs de Medidas
  getClientMeasurements,
  getClientMeasurementsHistory,
  getMeasurementById,
  saveClientMeasurements,
  deleteClientMeasurements,
} from "@/components/MedidasOftalmicas";

interface ClientWithOptionalFields extends Partial<Client> {
  fechaNacimiento?: string;
  tipoCliente?: string;
}

const TomarMedidas = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const { selectedTienda, setSelectedTienda } = useStore();
  const similares = useCrearClienteSinDuplicados();

  const isMedidor = user?.role === "Medidor";

  const availableStores = useMemo(() => {
    if (isMedidor) {
      const storeIds = user?.tiendaIds ?? (user?.tiendaId ? [user.tiendaId] : []);
      if (storeIds.length > 0) {
        return TIENDAS.filter((t) => storeIds.includes(t.id));
      }
      return TIENDAS;
    }
    return [];
  }, [isMedidor, user]);

  const isStoreSelected =
    !isMedidor || (selectedTienda && selectedTienda !== "" && selectedTienda !== "todas");

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedClient, setSelectedClient] = useState<ClientWithOptionalFields | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const [lejosDerecho, setLejosDerecho] = useState<EyeMeasurement>({ ...emptyEye });
  const [lejosIzquierdo, setLejosIzquierdo] = useState<EyeMeasurement>({ ...emptyEye });
  const [cercaDerecho, setCercaDerecho] = useState<EyeMeasurement>({ ...emptyEye });
  const [cercaIzquierdo, setCercaIzquierdo] = useState<EyeMeasurement>({ ...emptyEye });
  const [dip, setDip] = useState("");
  const [add, setAdd] = useState("");
  const [nota, setNota] = useState("");
  const [soloCerca, setSoloCerca] = useState(false);
  const [medidaIdActual, setMedidaIdActual] = useState<string | null>(null);

  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [isEditClientOpen, setIsEditClientOpen] = useState(false);
  const [isCreatingClient, setIsCreatingClient] = useState(false);
  const [isUpdatingClient, setIsUpdatingClient] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showMeasurementsModal, setShowMeasurementsModal] = useState(false);

  useEffect(() => {
    if (isMedidor && availableStores.length === 1 && !selectedTienda) {
      setSelectedTienda(availableStores[0].id);
    }
  }, [isMedidor, availableStores, selectedTienda, setSelectedTienda]);

  const handleSearch = useCallback(async () => {
    if (!searchTerm.trim()) {
      setClients([]);
      return;
    }

    if (!isStoreSelected) {
      toast({
        title: "Selecciona una tienda",
        description: "Debes seleccionar una tienda para buscar clientes",
        variant: "destructive",
      });
      return;
    }

    setIsSearching(true);
    try {
      const results = await searchClients(searchTerm.trim());
      setClients(results);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudieron buscar los clientes",
        variant: "destructive",
      });
    } finally {
      setIsSearching(false);
    }
  }, [searchTerm, isStoreSelected, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      handleSearch();
    }, 300);
    return () => clearTimeout(timer);
  }, [handleSearch]);

  // ✅ Filtrado estricto usando helper compartido desde MedidasOftalmicas
  const filteredClients = useMemo(
    () => filterClientsStrict(clients, searchTerm),
    [clients, searchTerm]
  );

  const resetMedidas = useCallback(() => {
    setLejosDerecho({ ...emptyEye });
    setLejosIzquierdo({ ...emptyEye });
    setCercaDerecho({ ...emptyEye });
    setCercaIzquierdo({ ...emptyEye });
    setDip("");
    setAdd("");
    setNota("");
    setSoloCerca(false);
    setMedidaIdActual(null);
  }, []);

  // Lo que se va escribiendo se guarda solo y se recupera si se sale sin guardar.
  const { iniciar: iniciarMedidas, descartar: descartarBorrador } = useBorradorMedidas(
    selectedClient?.id || null,
    { lejosDerecho, lejosIzquierdo, cercaDerecho, cercaIzquierdo, dip, add, nota, soloCerca, medidaId: medidaIdActual },
    (m) => {
      setLejosDerecho(m.lejosDerecho);
      setLejosIzquierdo(m.lejosIzquierdo);
      setCercaDerecho(m.cercaDerecho);
      setCercaIzquierdo(m.cercaIzquierdo);
      setDip(m.dip);
      setAdd(m.add);
      setNota(m.nota);
      setSoloCerca(m.soloCerca);
      setMedidaIdActual(m.medidaId);
    }
  );

  const handleSelectClient = useCallback(
    async (client: Client) => {
      setIsLoading(true);
      try {
        setSelectedClient(client);
        setSearchTerm("");
        setClients([]);

        const measurements = await getClientMeasurements(client.id);
        const recuperado = iniciarMedidas(client.id, measurements);
        if (recuperado) {
          toast({ title: "Medidas recuperadas", description: "Se recuperó lo que estabas llenando para este cliente" });
        } else if (measurements) {
          toast({ title: "Medidas cargadas", description: "Se cargaron las medidas más recientes del cliente" });
        }
      } catch (error: any) {
        toast({
          title: "Error",
          description: error.message || "No se pudieron cargar las medidas",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    },
    [toast, iniciarMedidas]
  );

  const handleLoadMedidaFromHistory = useCallback((medida: MedidaGuardada) => {
    setLejosDerecho(medida.lejosDerecho);
    setLejosIzquierdo(medida.lejosIzquierdo);
    setCercaDerecho(medida.cercaDerecho);
    setCercaIzquierdo(medida.cercaIzquierdo);
    setDip(medida.dip);
    setAdd(medida.add);
    setNota(medida.nota || "");
    setSoloCerca(esSoloCerca(medida));
    setMedidaIdActual(medida.id);
  }, []);

  const handleCreateClient = useCallback(
    async (data: any) => {
      if (!isStoreSelected) {
        toast({
          title: "Error",
          description: "Selecciona una tienda primero",
          variant: "destructive",
        });
        return;
      }

      setIsCreatingClient(true);
      try {
        const clientData = {
          nombre: data.nombre.trim(),
          apellidos: data.apellidos.trim(),
          carnet: data.carnet.trim(),
          celular: `${data.countryCode} ${data.celular}`,
          fecha_nacimiento: data.fechaNacimiento || null,
          tipoClienteId: data.tipoClienteId || null,
          zonaClienteId: data.zonaClienteId || null,
        };

        const r = await similares.guardar(clientData);
        if (!r) return;

        setSelectedClient(r.cliente);
        setIsNewClientOpen(false);
        iniciarMedidas(r.cliente.id, null);
        toast({ title: mensajeCliente(r) });
      } catch (error: any) {
        toast({
          title: "Error",
          description: error.message || "Error al crear el cliente",
          variant: "destructive",
        });
      } finally {
        setIsCreatingClient(false);
      }
    },
    [isStoreSelected, toast, iniciarMedidas, similares.guardar]
  );

  const handleUpdateClient = useCallback(
    async (data: ClientFormData) => {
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
    },
    [selectedClient, toast]
  );

  const handleSaveMeasurements = useCallback(async () => {
    if (!selectedClient) {
      toast({
        title: "Error",
        description: "Seleccione un cliente primero",
        variant: "destructive",
      });
      return;
    }

    if (!isStoreSelected) {
      toast({
        title: "Error",
        description: "Selecciona una tienda primero",
        variant: "destructive",
      });
      return;
    }

    // ADD es opcional: vacío = sin medida de cerca.
    const addVacio = !add || add === "+" || add === "-";
    const addNum = addVacio ? 0 : parseFloat(add);
    if (isNaN(addNum)) {
      toast({
        title: "Error",
        description: "El valor de ADD no es válido",
        variant: "destructive",
      });
      return;
    }

    const hasLejos =
      lejosDerecho.esfera !== "" ||
      lejosDerecho.cilindro !== "" ||
      lejosDerecho.eje !== "" ||
      lejosIzquierdo.esfera !== "" ||
      lejosIzquierdo.cilindro !== "" ||
      lejosIzquierdo.eje !== "";

    const hasCerca = [cercaDerecho, cercaIzquierdo].some((o) => o.esfera !== "" || o.cilindro !== "" || o.eje !== "");

    if (soloCerca ? !hasCerca : !hasLejos && !(addNum > 0)) {
      toast({
        title: "Error",
        description: soloCerca ? "Ingrese las medidas de CERCA" : "Ingrese al menos las medidas de LEJOS",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    try {
      const completas = completarMedidas({ lejosDerecho, lejosIzquierdo, cercaDerecho, cercaIzquierdo, add, soloCerca });
      const measurementData: MedidasOftalmicasData = {
        clientId: selectedClient.id,
        medidaId: medidaIdActual,
        // Lo que quedó vacío se guarda como 0.
        lejosDerecho: completas.lejosDerecho,
        lejosIzquierdo: completas.lejosIzquierdo,
        cercaDerecho: completas.cercaDerecho,
        cercaIzquierdo: completas.cercaIzquierdo,
        dip,
        add,
        nota,
      };

      await saveClientMeasurements(measurementData);

      toast({
        title: "Medidas guardadas",
        description: medidaIdActual
          ? `Medida actualizada para ${selectedClient.nombre} ${selectedClient.apellidos}`
          : `Medidas registradas para ${selectedClient.nombre} ${selectedClient.apellidos}`,
      });

      descartarBorrador(selectedClient.id);
      setSelectedClient(null);
      resetMedidas();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "No se pudieron guardar las medidas",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  }, [
    selectedClient,
    medidaIdActual,
    lejosDerecho,
    lejosIzquierdo,
    cercaDerecho,
    cercaIzquierdo,
    dip,
    add,
    nota,
    soloCerca,
    isStoreSelected,
    toast,
    resetMedidas,
    descartarBorrador,
  ]);

  const tieneMedidasLejos =
    lejosDerecho.esfera !== "" ||
    lejosDerecho.cilindro !== "" ||
    lejosDerecho.eje !== "" ||
    lejosIzquierdo.esfera !== "" ||
    lejosIzquierdo.cilindro !== "" ||
    lejosIzquierdo.eje !== "";

  const tieneMedidasCerca =
    cercaDerecho.esfera !== "" ||
    cercaDerecho.cilindro !== "" ||
    cercaDerecho.eje !== "" ||
    cercaIzquierdo.esfera !== "" ||
    cercaIzquierdo.cilindro !== "" ||
    cercaIzquierdo.eje !== "";

  const tiendaNombre = useMemo(() => {
    if (!isMedidor) return user?.tiendaNombre || "";
    const tienda = TIENDAS.find((t) => t.id === selectedTienda);
    return tienda?.nombre || "";
  }, [isMedidor, selectedTienda, user?.tiendaNombre]);

  if (isMedidor && !isStoreSelected) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="pt-6 text-center">
            <div className="w-16 h-16 rounded-full bg-yellow-500/10 flex items-center justify-center mx-auto mb-4">
              <Store className="w-8 h-8 text-yellow-500" />
            </div>
            <h2 className="text-xl font-semibold mb-2">Selecciona una Tienda</h2>
            <p className="text-muted-foreground text-sm mb-6">
              Para tomar medidas, primero debes seleccionar la tienda en la que estás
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
    <div className="animate-fade-in space-y-4 md:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h1 className="text-xl md:text-2xl font-bold">Tomar Medidas</h1>
        <div className="flex flex-wrap items-center gap-2">
          {isMedidor && tiendaNombre && (
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5" />
              {tiendaNombre}
            </span>
          )}
          {selectedClient && (
            <Badge variant="outline" className="text-xs">
              Cliente seleccionado
            </Badge>
          )}
          {medidaIdActual && (
            <Badge variant="secondary" className="text-xs bg-amber-100 text-amber-700">
              Editando medida anterior
            </Badge>
          )}
        </div>
      </div>

      <Card>
        <CardHeader className="py-3 px-4 border-b">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <User className="w-4 h-4 text-primary" />
            Cliente
            {isMedidor && tiendaNombre && (
              <span className="text-xs text-muted-foreground ml-2">({tiendaNombre})</span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : selectedClient ? (
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="min-w-0">
                <p className="font-medium">
                  {selectedClient.nombre} {selectedClient.apellidos}
                </p>
                <p className="text-sm text-muted-foreground">
                  CI: {selectedClient.carnet} | Cel: {selectedClient.celular}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditClientOpen(true)}
                >
                  Editar
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedClient(null);
                    resetMedidas();
                  }}
                >
                  Cambiar
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por nombre, CI o celular..."
                    className="pl-10"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    disabled={!isStoreSelected}
                    autoComplete="off"
                  />
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setIsNewClientOpen(true)}
                  disabled={!isStoreSelected}
                >
                  <UserPlus className="w-4 h-4" />
                </Button>
              </div>
              {!isStoreSelected && (
                <p className="text-sm text-yellow-600 text-center py-2">
                  Selecciona una tienda para buscar clientes
                </p>
              )}
              {isSearching && (
                <div className="flex justify-center py-2">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              )}
              {!isSearching && filteredClients.length > 0 && (
                <div className="border rounded-lg max-h-60 overflow-y-auto">
                  {filteredClients.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => handleSelectClient(c)}
                      className="w-full text-left px-3 py-2 hover:bg-muted/50 text-sm border-b last:border-0"
                    >
                      <span className="font-medium">
                        {c.nombre} {c.apellidos}
                      </span>
                      <span className="text-muted-foreground ml-2">CI: {c.carnet}</span>
                    </button>
                  ))}
                </div>
              )}
              {!isSearching && searchTerm && filteredClients.length === 0 && isStoreSelected && (
                <p className="text-sm text-muted-foreground text-center py-2">
                  No se encontraron clientes
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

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
        nota={nota}
        setNota={setNota}
        soloCerca={soloCerca}
        setSoloCerca={setSoloCerca}
        medidaIdActual={medidaIdActual}
        setMedidaIdActual={setMedidaIdActual}
        onLoadMedida={handleLoadMedidaFromHistory}
      />

      <Button
        onClick={handleSaveMeasurements}
        className="w-full md:w-auto"
        size="lg"
        disabled={!selectedClient || isSaving || !isStoreSelected}
      >
        {isSaving ? (
          <>
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            Guardando...
          </>
        ) : (
          <>
            <Check className="w-4 h-4 mr-2" />
            {medidaIdActual ? "Actualizar Medidas" : "Guardar Medidas"}
          </>
        )}
      </Button>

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
    </div>
  );
};

export default TomarMedidas;