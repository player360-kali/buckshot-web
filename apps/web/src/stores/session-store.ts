import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { PlayerId, RoomId } from '@buckshot/types';

export interface SessionDetails {
  playerId: PlayerId;
  roomId: RoomId;
  sessionToken: string;
  name: string;
  pin: string;
  isHost: boolean;
}

export interface SetSession {
  (details: SessionDetails): void;
  (playerId: PlayerId, sessionToken: string): void;
}

export interface SessionStoreState {
  playerId: PlayerId | null;
  roomId: RoomId | null;
  sessionToken: string | null;
  name: string | null;
  pin: string | null;
  isHost: boolean;
  setSession: SetSession;
  setIsHost: (isHost: boolean) => void;
  clear: () => void;
  clearSession: () => void;
}

export const useSessionStore = create<SessionStoreState>()(
  persist(
    (set) => ({
      playerId: null,
      roomId: null,
      sessionToken: null,
      name: null,
      pin: null,
      isHost: false,
      setSession: ((playerIdOrDetails: PlayerId | SessionDetails, token?: string) => {
        if (typeof playerIdOrDetails === 'object') {
          set(playerIdOrDetails);
        } else {
          set({ playerId: playerIdOrDetails, sessionToken: token ?? null });
        }
      }) as SetSession,
      setIsHost: (isHost) => set({ isHost }),
      clear: () =>
        set({
          playerId: null,
          roomId: null,
          sessionToken: null,
          name: null,
          pin: null,
          isHost: false,
        }),
      clearSession: () =>
        set({
          playerId: null,
          roomId: null,
          sessionToken: null,
          name: null,
          pin: null,
          isHost: false,
        }),
    }),
    {
      name: 'buckshot-session',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        playerId: state.playerId,
        roomId: state.roomId,
        sessionToken: state.sessionToken,
        name: state.name,
        pin: state.pin,
        isHost: state.isHost,
      }),
    },
  ),
);
