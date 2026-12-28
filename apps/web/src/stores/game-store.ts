import { create } from 'zustand';
import type { GameState, PlayerId, Room, SecretEvent } from '@buckshot/types';

export interface GameStoreState {
  gameState: GameState | null;
  room: Room | null;
  playerId: PlayerId | null;
  secretEvents: SecretEvent[];
  setGameState: (state: GameState) => void;
  setRoom: (room: Room) => void;
  setPlayerId: (id: PlayerId) => void;
  addSecret: (event: SecretEvent) => void;
  clearSecret: () => void;
}

export const useGameStore = create<GameStoreState>((set) => ({
  gameState: null,
  room: null,
  playerId: null,
  secretEvents: [],
  setGameState: (gameState) => set({ gameState }),
  setRoom: (room) => set({ room }),
  setPlayerId: (playerId) => set({ playerId }),
  addSecret: (event) => set((state) => ({ secretEvents: [...state.secretEvents, event] })),
  clearSecret: () => set({ secretEvents: [] }),
}));
