export const MODELS = {
  // Shotgun (statik)
  shotgun: "/models/shotgun/main.glb",
  shotgunTabletop: "/models/shotgun/tabletop_shotgun.glb",
  shotgunWithHands: "/models/shotgun/with_hands.glb",
  shotgunBase: "/models/shotgun/base.glb",
  shotgunShell: "/models/shotgun/single_shell.glb",
  shotgunShellsBatch: "/models/shotgun/shells_batch.glb",

  briefcase: "/models/items/briefcase.glb",
  briefcaseLid: "/models/items/briefcase_lid.glb",

  // ── Item sub-parts ──────────────────────────────────────────
  // Adrenaline
  itemAdrenalineCap: "/models/items/adrenaline/adrenaline_cap.glb",
  itemAdrenalineBody: "/models/items/adrenaline/adrenaline_body.glb",

  // Beer
  itemBeerCap: "/models/items/beer/beer_cap.glb",
  itemBeerBody: "/models/items/beer/beer_body.glb",
  itemBeerTab: "/models/items/beer/beer_tab.glb",

  // Burner phone
  itemBurnerPhoneBody: "/models/items/burner_phone/phone_body.glb",
  itemBurnerPhoneScreen: "/models/items/burner_phone/phone_screen.glb",

  // Cigarette (4 sub-parts)
  itemCigarette: "/models/items/cigarette/cigarette.glb",
  itemCigaretteCap: "/models/items/cigarette/cigarette_cap.glb",
  itemCigaretteBody: "/models/items/cigarette/cigarette_body.glb",
  itemCigaretteLighter: "/models/items/cigarette/lighter.glb",

  // Glass (magnifying glass — intact + broken)
  itemGlassIntact: "/models/items/glass/glass_intact.glb",
  itemGlassBroken: "/models/items/glass/broken_glass.glb",

  // Handsaw
  itemHandsawBlade: "/models/items/handsaw/handsaw_blade.glb",
  itemHandsawHandle: "/models/items/handsaw/handsaw_handle.glb",

  // Inverter
  itemInverterBody: "/models/items/inverter/inverter_body.glb",
  itemInverterRotator: "/models/items/inverter/inverter_rotator.glb",

  // Jammer (4 buttons + body)
  itemJammerBody: "/models/items/jammer/jammer_body.glb",
  itemJammerButtonConfirm: "/models/items/jammer/button_confirm.glb",
  itemJammerButtonForward: "/models/items/jammer/button_forward.glb",
  itemJammerButtonLeft: "/models/items/jammer/button_left.glb",
  itemJammerButtonRight: "/models/items/jammer/button_right.glb",

  // Remote
  itemRemoteBlinker: "/models/items/remote/remote_blinker.glb",
  itemRemoteBody: "/models/items/remote/remote_body.glb",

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

  // VFX
  muzzleFlash: "/models/vfx/muzzle_flash.glb",
  muzzleFlashCone: "/models/vfx/muzzle_flash_cone.glb",
} as const;

export type ModelKey = keyof typeof MODELS;
