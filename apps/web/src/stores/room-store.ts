import { create } from 'zustand';
import type { PlayerId, Room } from '@buckshot/types';

interface RoomStoreState {
  room: Room | null;
  readyPlayerIds: PlayerId[];
  setRoom: (room: Room | null) => void;
  setReadyPlayerIds: (ids: PlayerId[]) => void;
  clear: () => void;
}

export const useRoomStore = create<RoomStoreState>((set) => ({
  room: null,
  readyPlayerIds: [],
  setRoom: (room) => set({ room }),
  setReadyPlayerIds: (readyPlayerIds) => set({ readyPlayerIds }),
  clear: () => set({ room: null, readyPlayerIds: [] }),
}));
