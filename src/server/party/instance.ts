import { createRooms } from './rooms.ts';

/** Salas do processo: uma instância só, compartilhada pelas rotas e pelo guard do acesso remoto. */
export const partyRooms = createRooms();
