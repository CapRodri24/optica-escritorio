// src/services/socketService.ts
import { io, Socket } from 'socket.io-client';

type EventCallback = (data: any) => void;

/** Servidor del WebSocket. Con API relativa ("/api", app de escritorio) es el mismo origen. */
const urlSocket = (): string => {
  const api = import.meta.env.VITE_API_URL as string | undefined;
  if (!api) return 'http://localhost:5000';
  if (api.startsWith('/')) return window.location.origin;
  return api.replace(/\/api\/?$/, '');
};

class SocketService {
  private static instance: SocketService;
  private socket: Socket | null = null;
  private listeners: Map<string, Set<EventCallback>> = new Map();
  private isConnected: boolean = false;
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 5;
  private tokenEnUso: string | null = null;

  private constructor() {}

  static getInstance(): SocketService {
    if (!SocketService.instance) {
      SocketService.instance = new SocketService();
    }
    return SocketService.instance;
  }

  /**
   * Conecta al servidor WebSocket
   */
  connect(): void {
    if (this.socket?.connected) {
      console.log('🔌 WebSocket ya está conectado');
      return;
    }

    const token = localStorage.getItem('opticavision_token');
    // Ya hay uno conectando con esta misma sesión: no abrir otro.
    if (this.socket?.active && this.tokenEnUso === token) return;
    // Sesión nueva o conexión descartada: se reemplaza (los listeners se conservan).
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
    }
    this.tokenEnUso = token;
    const userStr = localStorage.getItem('opticavision_user');
    const negocioId = localStorage.getItem('negocioId') || '1';
    const tiendaId = localStorage.getItem('selected_tienda') || 'todas';

    let userId = '';
    try {
      if (userStr) {
        const user = JSON.parse(userStr);
        userId = user.id_usuario || user.id || '';
      }
    } catch (e) {}

    this.socket = io(urlSocket(), {
      auth: {
        token,
        userId,
        negocioId,
        tiendaId
      },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    });

    this.setupListeners();
  }

  /**
   * Configura los listeners base del socket
   */
  private setupListeners(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('🔌 WebSocket conectado');
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.emitLocal('connect');
    });

    this.socket.on('disconnect', (reason) => {
      console.log(`🔌 WebSocket desconectado: ${reason}`);
      this.isConnected = false;
      this.emitLocal('disconnect', { reason });
    });

    this.socket.on('connect_error', (error) => {
      console.error('❌ Error de conexión WebSocket:', error);
      this.reconnectAttempts++;
      
      if (this.reconnectAttempts === this.maxReconnectAttempts) {
        console.warn('⚠️ Sin conexión en tiempo real: se sigue reintentando');
        this.emitLocal('connect_error', { error, fatal: true });
      }
    });

    // Eventos de negocio - se manejan automáticamente
    this.socket.on('nueva-venta', (data) => {
      this.emitLocal('nueva-venta', data);
    });

    this.socket.on('venta-anulada', (data) => {
      this.emitLocal('venta-anulada', data);
    });

    this.socket.on('inventario-actualizado', (data) => {
      this.emitLocal('inventario-actualizado', data);
    });

    this.socket.on('cliente-actualizado', (data) => {
      this.emitLocal('cliente-actualizado', data);
    });

    this.socket.on('pago-pendiente-actualizado', (data) => {
      this.emitLocal('pago-pendiente-actualizado', data);
    });

    this.socket.on('entrega-pendiente-actualizada', (data) => {
      this.emitLocal('entrega-pendiente-actualizada', data);
    });

    this.socket.on('caja-actualizada', (data) => {
      this.emitLocal('caja-actualizada', data);
    });

    this.socket.on('refresh', (data) => {
      this.emitLocal('refresh', data);
    });
  }

  /**
   * Emite un evento localmente (a los listeners registrados)
   */
  private emitLocal(event: string, data?: any): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error en listener ${event}:`, error);
        }
      });
    }
  }

  /**
   * Registra un listener para un evento
   */
  on(event: string, callback: EventCallback): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);

    // Retorna función para desuscribirse
    return () => {
      this.off(event, callback);
    };
  }

  /**
   * Elimina un listener
   */
  off(event: string, callback?: EventCallback): void {
    if (callback) {
      const callbacks = this.listeners.get(event);
      if (callbacks) {
        callbacks.delete(callback);
        if (callbacks.size === 0) {
          this.listeners.delete(event);
        }
      }
    } else {
      this.listeners.delete(event);
    }
  }

  /**
   * Desconecta el WebSocket
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
      this.listeners.clear();
    }
  }

  /**
   * Verifica si está conectado
   */
  isConnectedToSocket(): boolean {
    return this.isConnected && !!this.socket?.connected;
  }

  /**
   * Obtiene el socket (para uso avanzado)
   */
  getSocket(): Socket | null {
    return this.socket;
  }

  /**
   * Emite un evento al servidor
   */
  emit(event: string, data?: any): void {
    if (this.socket?.connected) {
      this.socket.emit(event, data);
    } else {
      console.warn(`⚠️ No se puede emitir ${event}: socket no conectado`);
    }
  }
}

// Exportar instancia única
export const socketService = SocketService.getInstance();

// Hook para usar en React
export const useSocket = () => {
  return socketService;
};

export default socketService;