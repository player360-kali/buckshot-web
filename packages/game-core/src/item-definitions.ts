import type { ItemDefinition, ItemType } from '@buckshot/types';

export const ITEMS: Record<ItemType, ItemDefinition> = {
  beer: {
    type: 'beer',
    name: 'Beer',
    description: 'Ejects the current shell. Advances turn.',
    consumable: true,
    requiresTarget: false,
  },
  magnifying_glass: {
    type: 'magnifying_glass',
    name: 'Magnifying Glass',
    description: 'Reveals the current shell to you.',
    consumable: true,
    requiresTarget: false,
  },
  cigarettes: {
    type: 'cigarettes',
    name: 'Cigarettes',
    description: 'Restores 1 HP (up to max).',
    consumable: true,
    requiresTarget: false,
  },
  hand_saw: {
    type: 'hand_saw',
    name: 'Hand Saw',
    description: 'Next live shot deals 2 damage.',
    consumable: true,
    requiresTarget: false,
  },
  handcuffs: {
    type: 'handcuffs',
    name: 'Handcuffs',
    description: 'Target skips their next turn.',
    consumable: true,
    requiresTarget: true,
  },
  inverter: {
    type: 'inverter',
    name: 'Inverter',
    description: 'Flips the current shell type (live ↔ blank).',
    consumable: true,
    requiresTarget: false,
  },
  burner_phone: {
    type: 'burner_phone',
    name: 'Burner Phone',
    description: 'Reveals a future shell position to you.',
    consumable: true,
    requiresTarget: false,
  },
  expired_medicine: {
    type: 'expired_medicine',
    name: 'Expired Medicine',
    description: '50%: +2 HP, 50%: -1 HP.',
    consumable: true,
    requiresTarget: false,
  },
  adrenaline: {
    type: 'adrenaline',
    name: 'Adrenaline',
    description: "Steal target's item and use it immediately.",
    consumable: true,
    requiresTarget: true,
  },
  remote: {
    type: 'remote',
    name: 'Remote',
    description: 'Reverses turn direction (CW ↔ CCW).',
    consumable: true,
    requiresTarget: false,
  },
  jammer: {
    type: 'jammer',
    name: 'Jammer',
    description: 'Target skips their next turn.',
    consumable: true,
    requiresTarget: true,
  },
};

export function isItemType(value: string): value is ItemType {
  return Object.prototype.hasOwnProperty.call(ITEMS, value);
}

export function getItemDefinition(type: ItemType): ItemDefinition {
  return ITEMS[type];
}
