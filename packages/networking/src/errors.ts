import type { ActionError } from '@buckshot/types';

/** Errors emitted by the network/server layer, alongside game errors. */
export type NetworkErrorCode =
  | 'room_not_found'
  | 'room_full'
  | 'invalid_pin'
  | 'already_in_room'
  | 'not_host'
  | 'room_not_joinable'
  | 'session_expired'
  | 'invalid_session'
  | 'game_not_started'
  | 'game_already_started'
  | 'not_enough_players'
  | 'players_not_ready'
  | 'action_duplicate'
  | 'waiting_for_players'
  | 'kick_too_early'
  | 'invalid_payload'
  | 'rate_limited'
  | 'internal_error';

export type AckError = NetworkErrorCode | ActionError;

export type AckResponse<T = void> =
  { ok: true; data: T } | { ok: false; error: AckError; message?: string };

export function ok<T>(data: T): AckResponse<T> {
  return { ok: true, data };
}

export function fail(error: AckError, message?: string): AckResponse<never> {
  return { ok: false, error, ...(message === undefined ? {} : { message }) };
}
