// src/api/socketHelper.ts
import { socketService } from '../services/socketService';

/**
 * Asegura que el WebSocket esté conectado
 * Úsalo al inicio de cualquier función API
 */
export const ensureSocketConnected = (): void => {
  if (!socketService.isConnectedToSocket()) {
    socketService.connect();
  }
};

/**
 * Escucha eventos de WebSocket
 * @param event - Nombre del evento
 * @param callback - Función a ejecutar
 */
export const onSocketEvent = (event: string, callback: (data: any) => void) => {
  return socketService.on(event, callback);
};

/**
 * Emite un evento por WebSocket
 */
export const emitSocketEvent = (event: string, data?: any) => {
  socketService.emit(event, data);
};

/**
 * Hook para usar en componentes
 */
export { socketService };