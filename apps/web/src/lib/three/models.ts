export const MODELS = {
  // Shotgun (statik)
  shotgun: "/models/shotgun/main.glb",
  shotgunTabletop: "/models/shotgun/tabletop_shotgun.glb",
  shotgunWithHands: "/models/shotgun/with_hands.glb",
  shotgunBase: "/models/shotgun/base.glb",
  shotgunShell: "/models/shotgun/single_shell.glb",
  shotgunShellsBatch: "/models/shotgun/shells_batch.glb",

  // Items
  briefcase: "/models/items/briefcase.glb",
  briefcaseLid: "/models/items/briefcase_lid.glb",
  itemBeer: "/models/items/beer.glb",
  itemCigarettes: "/models/items/cigarettes.glb",
  itemHandsaw: "/models/items/handsaw.glb",
  itemBurnerPhone: "/models/items/burner_phone.glb",
  itemInverter: "/models/items/inverter.glb",
  itemJammer: "/models/items/jammer.glb",
  itemBriefcase: "/models/items/briefcase.glb",

  // Tabletop
  healthCounter: "/models/tabletop/health_counter.glb",
  shellMachine: "/models/tabletop/shell_machine.glb",
  briefcaseMachine: "/models/tabletop/briefcase_machine.glb",
  turnOrder: "/models/tabletop/turn_order.glb",
  winnerLight: "/models/tabletop/winner_light.glb",
  ownMonitor: "/models/tabletop/own_monitor.glb",
  tableGreenMaterial: "/models/tabletop/tabletop_main.glb",
  tableWood: "/models/tabletop/tabletop_wood.glb",
  tableItemRemoverLid: "/models/tabletop/tabletop_item_remover_lid.glb",
  centralRotateSequence: "/models/tabletop/central_rotate_sequence.glb",
  tableRotatorRing: "/models/tabletop/tabletop_rotator_ring.glb",
  rotatorArmPivot: "/models/tabletop/rotator_arm_pivot.glb",
  rotatorArmBase: "/models/tabletop/rotator_arm_base.glb",

  // Shell machine (12 files) — eski `shellMachine`ni olib tashlash
  shellLids: "/models/shell_machine/shell_machine_lids.glb",
  shellSectionOne: "/models/shell_machine/section_one.glb",
  shellSectionTwo: "/models/shell_machine/section_two.glb",
  shellSectionBridge: "/models/shell_machine/section_bridge.glb",
  shellBridgeSupport: "/models/shell_machine/bridge_support.glb",
  shellHorizontalPlate: "/models/shell_machine/horizontal_plate.glb",
  shellCarrierMain: "/models/shell_machine/carrier_main.glb",
  shellCarrierPoles: "/models/shell_machine/carrier_poles.glb",
  shellSequenceFirst: "/models/shell_machine/sequence_first.glb",
  shellSequenceMiddle: "/models/shell_machine/sequence_middle.glb",
  shellSequenceLast: "/models/shell_machine/sequence_last.glb",
  shellSequenceConnector: "/models/shell_machine/sequence_connector.glb",
  blueShell: "/models/shell_machine/blue_shell.glb",
  redShell: "/models/shell_machine/red_shell.glb",

  // Characters
  handsBriefcase: "/models/characters/hands_briefcase.glb",
  E: "/models/characters/gambler.glb",
  N: "/models/characters/welding_mask.glb",
  S: "/models/characters/respirator.glb",
  W: "/models/characters/gas_mask.glb",

  // Environment
  main: "/models/environment/main.glb",
  room: "/models/environment/room.glb",
  backroom4: "/models/environment/backroom_4.glb",
  backroom6: "/models/environment/backroom_6.glb",
  interior4: "/models/environment/interior_4.glb",
  interior5: "/models/environment/interior_5.glb",

  // VFX
  muzzleFlash: "/models/vfx/muzzle_flash.glb",
  muzzleFlashCone: "/models/vfx/muzzle_flash_cone.glb",
} as const;

export type ModelKey = keyof typeof MODELS;
