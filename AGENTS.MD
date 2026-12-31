# AGENTS.md — Buckshot Web Edition

## 0. Bu fayl haqida

Bu fayl — loyihaning yagona haqiqat manbai (single source of truth).
Har bir AI / Codex / CLI ish boshlashdan oldin shu faylni to'liq o'qishi shart.
Agar kod va bu fayl ziddiyatga tushsa — foydalanuvchiga xabar ber va
qaysi biri to'g'ri ekanini so'ra. Hech qachon o'zboshimchalik bilan
o'zgartirma.

Bu fayl **hozirgi holatga mos** — eski (allaqachon bajarilgan yoki
eskirgan) qismlar yangilangan. Faqat o'yin qoidalari, itemlar va
networking kontraktlari o'z holicha qoldirilgan (server ularga muvofiq
ishlaydi).

---

## 1. Loyiha haqida

**Buckshot Web Edition** — React, Vite, NestJS va Socket.IO asosida
yaratiladigan browser-based 3D multiplayer o'yin. Asl _Buckshot Roulette_
(Mike Klubnika) o'yinining multiplayer mexanikasini 1:1 takrorlaydi,
lekin **mustaqil original mahsulot** sifatida: barcha 3D modellar,
teksturalar, audio va UI assetlar o'zimizniki bo'lishi shart.

Maqsad:

- Cinematic atmosfera, birinchi shaxs kamerasi.
- Navbatga asoslangan multiplayer (2–4 o'yinchi).
- Interaktiv muhit, inventar, animatsiyalar, yuqori sifatli audio.
- Desktop, Android va iOS brauzerlarda ishlash.

**Auth, XP, account, coin, matchmaking — YO'Q.** Kirish faqat:

1. Ism kiritish.
2. "Create Room" → 6 xonali PIN generatsiya qilinadi.
3. Yoki "Join Room" → PIN kiritish.

Hozircha faqat **local/LAN** o'ynash. Keyinchalik (o'yin mualliflari
ruxsati bilan) global server qo'shiladi.

---

## 2. Texnologiyalar

### Frontend

- React 19, Vite, TypeScript (strict)
- Three.js, @react-three/fiber v9, @react-three/drei v10
- Tailwind CSS 4 (shadcn/ui hozircha ishlatilmaydi — `@buckshot/ui`da
  faqat `cn()` bor)

### Backend

- NestJS, TypeScript (strict), Socket.IO, Zod
- In-memory storage (Redis yo'q)

### 3D / multimedia

- GLTF/GLB, Web Audio API (audio hozircha integratsiya qilinmagan)
- `gltf-transform` CLI — GLB fayllarni tekshirish uchun (faqat inspection)

Yangi dependency qo'shishdan oldin afzallik/kamchilikni yozib,
foydalanuvchidan tasdiq ol. `any` taqiqlanadi.

---

## 3. Platformalar

- Desktop browsers (mouse + keyboard).
- Android browsers (touch).
- iOS browsers (touch).
- Responsive UI va responsive 3D rendering majburiy.
- Mobile — **asosiy pain point** (browser chrome, aspect ratio).
  `StageContainer` 16:9 letterbox, fullscreen va landscape lock bilan
  hal qiladi.

---

## 4. Monorepo tuzilmasi

```

buckshot_web/
├── apps/
│ ├── web/ # React + Vite frontend
│ └── server/ # NestJS + Socket.IO backend
├── packages/
│ ├── config/ # @buckshot/config
│ ├── types/ # @buckshot/types
│ ├── schemas/ # @buckshot/schemas
│ ├── game-core/ # @buckshot/game-core
│ ├── networking/ # @buckshot/networking
│ └── ui/ # @buckshot/ui
├── AGENTS.md
└── package.json

```

### Paketlar va ularning vazifalari

| Paket                  | Vazifa                                                | Bog'liqliklar                   |
| ---------------------- | ----------------------------------------------------- | ------------------------------- |
| `@buckshot/config`     | Base TS/oxlint/prettier, env validation, konstantalar | —                               |
| `@buckshot/types`      | Sof TypeScript: interfaces, enums, branded IDs        | —                               |
| `@buckshot/schemas`    | Zod schemalar, runtime validation                     | `types`                         |
| `@buckshot/game-core`  | Sof game engine (state machine, qoidalar, RNG)        | `types`, `schemas`              |
| `@buckshot/networking` | Socket.IO event kontraktlari + Zod validatorlar       | `types`, `schemas`, `game-core` |
| `@buckshot/ui`         | Reusable React komponentlar (hozircha faqat `cn()`)   | `types`                         |

**Bog'liqlik yo'nalishi:**

```

config → hammasi
types → schemas → game-core → networking
types → ui

```

**Muhim:**

- `types` — zero runtime deps.
- `game-core` — sof funksiya `(state, action) => newState | error`,
  Socket.IO yoki NestJS'ga bog'liq EMAS.
- `@buckshot/types`, `schemas`, `game-core`, `networking`, `apps/server`
  — **sababsiz o'zgartirmang**. Ular to'liq ishlaydi va 35+ test o'tgan.
- `ui` — `game-core`ni import qilmaydi.

---

## 5. O'yin qoidalari (Buckshot Roulette 1:1)

_(Server allaqachon shu qoidalarga muvofiq to'liq ishlaydi)_

### 5.1. Asosiy loop

- Shotgun **live** (qizil) va **blank** (kulrang) shelllar bilan
  tasodifiy tartibda yuklanadi.
- O'yinchilarga **nechta live va nechta blank borligi** ko'rsatiladi,
  lekin tartibi noma'lum.
- Har navbatda o'yinchi qurolni **o'ziga** yoki **raqibiga** qaratib
  otadi.
- **O'ziga blank bilan otsa** → navbat saqlanadi (yana o'q uzadi).
- **O'ziga live bilan otsa** → HP -1, navbat o'tadi.
- **Raqibga blank bilan otsa** → hech narsa bo'lmaydi, navbat o'tadi.
- **Raqibga live bilan otsa** → HP -1, navbat o'tadi.
- HP 0 bo'lgan o'yinchi **eliminatsiya** qilinadi.
- Oxirgi tirik qolgan o'yinchi — **g'olib**.

### 5.2. Round tuzilmasi (multiplayer)

- O'yin **3 round**dan iborat (sozlanadi).
- **Round 1:** HP = 3 (default), itemlar tarqatiladi (3 ta).
- **Round 2:** HP = 4, itemlar tarqatiladi (3 ta).
- **Round 3:** HP = 5, itemlar tarqatiladi (3 ta).
- Har round boshida shellar qayta yuklanadi.
- **HP 0 bo'lgan o'yinchi keyingi roundda qatnashmaydi** (eliminatsiya).
- Round tugagach, tirik qolganlar keyingi roundga o'tadi.

### 5.3. Turn order (multiplayer)

- **Host birinchi navbatni oladi.**
- Navbat **clockwise** (soat yo'nalishi) bo'yicha aylanadi.
- **Remote** item ishlatilsa → yo'nalish **counter-clockwise**ga o'zgaradi.
- 2 o'yinchili o'yinda Remote **hech narsa qilmaydi**.
- **Jammer** yoki **Handcuffs** ishlatilgan o'yinchi keyingi navbatini
  o'tkazib yuboradi.

### 5.4. Shell loading

- Har round boshida host sozlamalariga ko'ra shell soni belgilanadi.
- **Random 1..10** (agar host "random" tanlasa) yoki host qiymati (4..10).
- Live/blank nisbati **random 0..1** (0 = all blank, 1 = all live) yoki host qiymati.
- **Shell tartibi hech qachon clientga to'liq yuborilmaydi** — faqat
  live/blank soni ko'rsatiladi.
- Shell tugagach — **qayta yuklanadi** (round davom etadi), round tugashi
  faqat HP 0 bo'lganda.

---

## 6. Itemlar (to'liq ro'yxat)

### 6.1. Multiplayer itemlari (9 ta — `ItemType`da mavjud)

| Item                 | Effekt                                                                   |
| -------------------- | ------------------------------------------------------------------------ |
| **Beer**             | Joriy shellni chiqaradi (eject), **navbat o'tadi**                       |
| **Hand Saw**         | Keyingi shot **2 damage** (faqat live bilan)                             |
| **Magnifying Glass** | Joriy shell turini ko'rsatadi                                            |
| **Cigarettes**       | +1 HP (max HP dan oshmaydi)                                              |
| **Burner Phone**     | "N-shell: X live, Y blank" ma'lumoti                                     |
| **Adrenaline**       | Raqib itemini o'g'irlab, darhol ishlatadi                                |
| **Inverter**         | Joriy shell turini o'zgartiradi (live ↔ blank)                           |
| **Jammer**           | Tanlangan o'yinchi navbatini o'tkazib yuboradi                           |
| **Remote**           | Turn order yo'nalishini o'zgartiradi (CW ↔ CCW). 2 o'yinchida ishlamaydi |

> **Eslatma:** `handcuffs` va `expired_medicine` — dealer-only, multiplayer'da
> YO'Q (olib tashlangan). `ItemType`dan ham olib tashlangan.

> **Muhim:** `Inverter` — shell turini, `Remote` — navbat yo'nalishini.
> Aralashtirmang.

### 6.2. Item distribution

- Round 1: **3 ta** item har o'yinchiga.
- Round 2: **3 ta** item har o'yinchiga.
- Round 3: **3 ta** item har o'yinchiga.
- Itemlar **random** tanlanadi.
- Har o'yinchining inventari cheklangan (default 8 slot).
- Inventory to'lgan bo'lsa — qo'shimcha item berilmaydi.

### 6.3. Item ishlatish qoidalari

- `Beer` — navbat **o'tadi** (`advanceTurn: true`).
- Boshqa barcha itemlar — navbat **saqlanadi** (`advanceTurn: false`).
- `Adrenaline` — raqib itemini o'g'irlab, **darhol** ishlatadi; navbat
  `advanceTurn` ichki itemga bog'liq (beer o'g'irlansa — navbat o'tadi).
- Targeted itemlar: `handcuffs`, `jammer`, `adrenaline` — `targetPlayerId` talab qiladi.
- `Adrenaline` — qo'shimcha `targetItemId` talab qiladi.

---

## 7. Multiplayer arxitekturasi

### 7.1. Umumiy tamoyillar

- **Server-authoritative**: barcha game state serverda. Client faqat
  **intent** (action) yuboradi.
- Client shell tartibini, boshqa o'yinchining inventarini yoki maxfiy
  ma'lumotni bilmaydi.
- Har bir action **Zod** bilan validatsiya qilinadi.
- **Duplicate event protection**: `actionId` (UUID), server `processedActionIds`
  set'ida tekshiradi.
- **Server-side timers**: turn timeout (default 30s). Har action'da timer
  **reset** bo'ladi (item ishlatish, shoot, h.k.).
- **Reconnection**: `playerId` + `sessionToken` orqali. `reconnectTimeoutMs`
  (default 60s).

### 7.2. Room lifecycle

```

create_room → lobby → starting → playing → round_end → playing → ... → game_end

```

- `lobby`: o'yinchilar yig'ilmoqda, host sozlamalarni o'zgartiradi.
- `starting`: round boshlanmoqda, shellar yuklanmoqda, itemlar tarqatilmoqda.
- `playing`: navbat o'ynalmoqda.
- `round_end`: round tugadi, HP yangilanadi.
- `game_end`: bitta o'yinchi qoldi.

### 7.3. Room sozlamalari (host)

```typescript
interface RoomConfig {
  maxPlayers: 2 | 3 | 4;
  pin: string; // 6 xonali
  startingHp: number | "random";
  shellsPerRound: number | "random";
  liveRatio: number | "random";
  itemsPerRound: number | "random" | readonly [number, number, number];
  maxItemsPerPlayer: number;
  turnOrder: "clockwise" | "counter-clockwise";
  turnTimeoutMs: number;
  firstPlayerId: PlayerId | null;
}
```

### 7.4. GameConfig (global defaults)

```typescript
export interface GameConfig {
  minPlayers: 2;
  maxPlayers: 4;
  startingHp: number;
  roundHpProgression: readonly [number, number, number];
  shellsPerRound: number;
  liveRatio: number;
  itemsPerRound: number;
  turnTimeoutMs: number;
  reconnectTimeoutMs: number;
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  minPlayers: 2,
  maxPlayers: 4,
  startingHp: 3,
  roundHpProgression: [3, 4, 5] as const,
  shellsPerRound: 10,
  liveRatio: 0.5,
  itemsPerRound: 3,
  turnTimeoutMs: 30_000,
  reconnectTimeoutMs: 60_000,
} as const;
```

**Muhim:** `DEFAULT_ROOM_CONFIG` (server) `DEFAULT_ROOM_CONFIG_VALUES`dan
hosil qilinadi (types/src/room.ts), u esa `DEFAULT_GAME_CONFIG`dan
hosil qilinadi. **Single source of truth — hardcoded qiymatlar yo'q.**

### 7.5. Socket.IO event kontraktlari

**Client → Server:**

- `room:create` — `{ name, config }`
- `room:join` — `{ name, pin }`
- `room:leave`
- `room:ready` — ready toggle
- `room:update_config`
- `game:start`
- `game:action` — `{ actionId, action: TurnAction }`
- `session:resume` — `{ sessionToken }`

**Server → Client:**

- `room:state` — to'liq room state (+ gameState bo'lsa)
- `game:round_started` — round boshi
- `game:action_result` — `{ state, room, publicEvents }`
- `game:secret` — faqat bitta o'yinchiga (magnifier, burner phone)
- `game:end` — g'olib
- `game:state_sync` — reconnect paytida
- `error` — `{ code, message }`

### 7.6. TurnAction (discriminated union)

```typescript
type TurnAction =
  | { type: "shoot_self" }
  | { type: "shoot_opponent"; targetPlayerId: PlayerId }
  | {
      type: "use_item";
      itemId: ItemId;
      itemType: ItemType;
      targetPlayerId?: PlayerId;
      targetItemId?: ItemId;
    };
```

### 7.7. PublicEvent turlari (server → client broadcast)

- `shot` — `{ actorPlayerId, targetPlayerId, isSelfShot, shellType, damage, turnKept }`
- `hp_changed` — `{ playerId, hp, delta }`
- `player_eliminated` — `{ playerId }`
- `turn_changed` — `{ currentPlayerId }`
- `turn_timeout` — `{ playerId }`
- `player_turn_skipped` — `{ playerIds: PlayerId[] }` yoki `{ playerId }`
- `item_used` — `{ playerId, itemType }`
- `shell_ejected` — `{ byPlayerId }`
- `shell_revealed` — `{ shellType }` (secret, targetPlayerId bilan)
- `shell_position_revealed` — `{ position, shellType }` (secret)
- `shell_inverted` — `{ byPlayerId }`
- `saw_activated` — `{ playerId }`
- `direction_changed` — `{ newDirection }`
- `item_stolen` — `{ playerId, fromPlayerId, itemType }`
- `shells_reloaded` — `{ shellsCount, liveCount, blankCount }`
- `round_started` — `{ roundNumber, hp, shellsCount }`

---

## 8. 3D rendering va camera

### 8.1. Asosiy qoida — "React GLBga buyuradi"

Bu loyihaning **eng muhim texnik prinsipi**:

> 3D modellar **statik GLB** sifatida yuklanadi (model, material, texture —
> React nazorat qiladi). Animatsiyalar **deyarli har doim procedural** —
> `useFrame`, `useRef`, keyframe sampling. Godot'ning GLB klip'lari
> deyarli ishlatilmaydi.

**Sabab (tajriba bilan tasdiqlangan):**

- `table.glb` va boshqa ba'zi GLB klip'lari — **bo'sh stub'lar**
  (duration 0.00s, 1 key).
- `KHR_animation_pointer` extension (shotgun barrel grow/remove/RESET) —
  Three.js qo'llab-quvvatlamaydi.
- `KHR_node_visibility` — qo'llab-quvvatlamaydi.
- `GODOT_single_root` — Godot-specific, Three.js'da warning.
- `THREE.Clock` deprecated (R3F/Drei ichida), `PCFSoftShadowMap` removed →
  `PCFShadowMap` ishlatiladi.
- Godot `rotation` YXZ tartibida, Three.js XYZ tartibida — Euler
  qiymatlarini to'g'ridan-to'g'ri ko'chirish xato.

### 8.2. Komponent qoidalari

**`Model.tsx`** — `useGLTF(path)` + **majburiy klonlash**:

```tsx
const cloned = useMemo(() => scene.clone(true), [scene]);
return <primitive object={cloned} {...props} />;
```

Klonlash MAJBURIY — bir xil modelni bir necha marta ishlatish uchun
(health counterlar, shell vagonlari, gambler boshliqlar). Busiz Three.js
faqat bitta nusxa ko'rsatadi (bitta ota-ona qoidasi).

**`ModelAnimated.tsx`** — `SkeletonUtils.clone(scene)` + `useAnimations(animations, cloned)`
(ref emas, **cloned** object). Skinned mesh uchun `SkeletonUtils`.

**`useFrame` priority** — root animator `useFrame(fn, -1)` (priority -1) —
children o'sha frame'da yangi vaqtni ko'rsin.

### 8.3. Camera

- Hybrid first-person camera (fixed cinematic framing + limited rotation).
- Camera system gameplay logic'dan mustaqil.
- `CAMERA_TARGET = [0, 0.3, 0]`.
- `SEATS[seat].camera` — har seat uchun POV.
- `CameraController` — `pov`, `tableCenter`, `shellMachine`, `inventory`,
  `focusPlayer` view'lari, 600ms transition.
- Free-look (focusPlayer mode'da) — right-click drag, **faqat yaw** (X-o'q),
  360°, release → POV'ga qaytish.
- `SEAT_POSITION_ANGLE` va `SEAT_LOOK_YAW_ADJUST` — alohida constantlar
  (position va look bir-biridan mustaqil).

### 8.4. Adaptive graphics

- **Low:** 30 FPS target, reduced resolution, minimal post-processing.
- **Medium:** 45–60 FPS, balanced.
- **High:** 60 FPS, full quality.
- `detectDevice()` → `DeviceInfo`, `QUALITY_PRESETS[tier]`.

---

## 9. Audio system

**HOZIRCHA INTEGRATSIYA QILINMAGAN.** 105 ta `.ogg`/`.wav` fayl
`apps/web/public/audio/`da tayyor (SFX + `music/` subfolder).

`lib/audio.ts` — minimal `playSound` / `preloadAudio` (HTMLAudioElement pool).
`GamePage`da ishlatiladi: gunshot (live/blank), HP down, winner.

Kelajakda: to'liq `AudioManager`, `MusicController`, `AmbientController`,
`SoundEffectController`, `SpatialAudioController`, `VolumeController`.
Audio gameplay'dan mustaqil.

---

## 10. Asset management

Barcha assetlar `apps/web/public/` da. Godot `.import` fayllari **O'CHIRILGAN**.

### 10.1. `models/`

**`models/shell_machine/`** — 12 ta fayl (FAOL VAZIFA):

```
shell_machine_lids.glb      section_one.glb         section_two.glb
section_bridge.glb          bridge_support.glb      horizontal_plate.glb
carrier_main.glb            carrier_poles.glb
sequence_first.glb          sequence_middle.glb     sequence_last.glb
sequence_connector.glb
```

**`models/tabletop/`**:

```
tabletop_wood.glb          tabletop_main.glb          health_counter.glb
own_health_clounter.glb    turn_order.glb             winner_light.glb
tabletop_rotator_ring.glb  central_rotate_sequence.glb
tabletop_item_remover_lid.glb
```

**`models/characters/`**:

```
welding_mask.glb   (N seat)
gambler.glb        (E seat)
respirator.glb     (S seat)
gas_mask.glb       (W seat)
hands_briefcase.glb
```

**`models/shotgun/`**:

```
main.glb   base.glb   with_hands.glb
single_shell.glb   shells_batch.glb
tabletop_shotgun.glb
```

**`models/items/`** — 9 ta item, sub-partlarga ajratilgan:

```
adrenaline/  (adrenaline_body, adrenaline_cap)
beer/        (beer_body, beer_cap, beer_tab)
burner_phone/ (phone_body, phone_screen)
cigarette/   (cigarette_body, cigarette_cap, cigarette, lighter)
glass/       (glass_intact, broken_glass)
handsaw/     (handsaw_blade, handsaw_handle)
inverter/    (inverter_body, inverter_rotator)
jammer/      (jammer_body, button_confirm, button_forward, button_left, button_right)
remote/      (remote_body, remote_blinker)
briefcase.glb, briefcase_lid.glb
```

**`models/environment/`**:

```
main.glb   room.glb   backroom_4.glb   backroom_6.glb
interior_4.glb   interior_5.glb
```

**`models/vfx/`**: `muzzle_flash.glb`, `muzzle_flash_cone.glb`.

### 10.2. `textures/`

```
health_counter_charge.png        (charge plane, PNG)
display_rounds.png               (monitor round raqami)
display_round_indicator.png      (monitor round indikatori)
health_counter_corruption.png    (HP corruption effekti)
```

`TEXTURES` const — `lib/three/textures.ts`.

### 10.3. `anim/` — Animated GLB (asosan ishlatilmaydi)

```
shotgun.glb (9 clips: RESET, barrel grow, barrel remove, RESET2, lock,
             unlock, RESET3, lock2, unlock2)
hands.glb, hands_on_table.glb, table.glb, winner_lightshow.glb
adrenaline.glb (4 klip: track_R_*)
```

**Muhim:** `table.glb`dagi 4 klip — **bo'sh**. `shotgun.glb`dagi
barrel grow/remove/RESET — `KHR_animation_pointer` (Three.js ko'rmaydi).
`hands.glb`, `hands_on_table.glb`, `winner_lightshow.glb` — tekshirilmagan,
ehtimol bo'sh.

**Qoida:** klip ishlatishdan oldin `gltf-transform inspect` bilan tekshiring:

```bash
gltf-transform inspect apps/web/public/anim/table.glb --format md | grep -A10 ANIMATIONS
```

Duration 0 yoki keyframes 1 bo'lsa — **procedural** qiling.

### 10.4. Audio

`audio/` — 105 ta `.ogg`/`.wav` (SFX + `music/`).

### 10.5. UI

`ui/` — 23 ta `.png` (HUD, screens).

### 10.6. Fonts

```
AveriaSerif-Bold.ttf, AveriaSerif-Regular.ttf
DOTMATRI.TTF         — DotMatrix
fake receipt.otf     — FakeReceipt
OLDSSCH_.TTF         — OldSchool
steelfish rg.otf     — Steelfish
```

`@font-face` — `index.css`da. Tailwind utility'lar:

- `font-heading` — Averia Serif
- `font-mono` — DotMatrix
- `font-receipt` — FakeReceipt
- `font-display` — Steelfish

Model path'lari: `lib/three/models.ts` (`MODELS`),
`lib/three/animations/clips.ts` (`CLIPS`),
`lib/three/textures.ts` (`TEXTURES`).

---

## 11. Code quality

- TypeScript **strict mode**.
- `any` — taqiqlanadi (iloji bo'lmasa, sababini commentda yoz).
- `import type` — type-only importlar uchun.
- Kichik, qayta ishlatiladigan modullar.
- Business logic ≠ UI logic.
- Frontend ↔ backend kontraktlari type-safe.
- Zod validation har chegarada.
- Keraksiz abstraction yo'q.
- Takroriy kod kamaytiriladi.
- Dependency'lar asossiz ko'paytirilmaydi.
- **`crypto.randomUUID()`** — HTTP (non-secure context)da ishlamaydi.
  `lib/uuid.ts`dagi `uuid()` fallback ishlatilsin (crypto.randomUUID →
  Math.random fallback).

---

## 12. Performance

Draw call optimization, geometry reuse, texture compression, lazy
loading, asset preloading, instanced rendering, memory management,
efficient React rendering, mobile GPU optimization.

3D va audio fayllar kerak bo'lmaganda yuklanmaydi. Memory leak va
ortiqcha GPU allocation taqiqlanadi.

---

## 13. Codex / AI ish tartibi (majburiy)

1. Ish boshlashdan oldin **shu AGENTS.md**ni to'liq o'qi.
2. Mavjud arxitekturani tushunmasdan fayl o'zgartirma.
3. Katta o'zgarishdan oldin **reja tuz** va foydalanuvchiga ko'rsat.
4. Vazifani kichik, tekshiriladigan bosqichlarga ajrat.
5. Har bosqichdan keyin `bun run typecheck` (root'dan) va mavjud testlarni
   bajar (`cd packages/game-core && bun test`).
6. **Ishlamaydigan yoki tekshirilmagan kodni "tayyor" dema**.
7. O'zgarishlarni qisqa qilib hujjatlashtir.
8. Ishlaydigan funksiyani sababsiz buzma.
9. Muhim qarorni foydalanuvchiga tushuntir.

**Qo'shimcha qoidalar (3D uchun):**

- **"React GLBga buyuradi"** — statik modellar React orqali boshqariladi,
  animatsiya procedural. GLB klip ishlatishdan oldin
  `gltf-transform inspect` bilan tekshir.
- **GLB fayllarni o'zgartirmang** — faqat **inspection** uchun CLI
  ishlatish mumkin:
  ```bash
  gltf-transform inspect <file.glb> --format md
  ```
- **Godot `rotation` (YXZ) → Three.js `rotation` (XYZ)** — Euler qiymatlarini
  to'g'ridan-to'g'ri ko'chirmang. Nisbiy rotatsiyani hisoblang yoki
  quaternion ishlat.
- **`Model.tsx`** klonlash fix'i — majburiy.
- **`@buckshot/types` / `schemas` / `game-core` / `networking` / `apps/server`**
  — o'zgartirmang (to'liq ishlaydi, testlangan).
- **`Model.tsx`, `ModelAnimated.tsx`, `Table.tsx`, `TableLights.tsx`,
  `HealthCounter.tsx`, `ChargeRow.tsx`, `PlayerMonitor.tsx`,
  `TabletopShotgun.tsx`** — ishlayotgan komponentlar, sababsiz
  o'zgartirmang.
- **`GameSceneContent` / `ItemModel` / `ItemOnTable` / `ShotgunPickup` /
  `GameInteraction`** — 3D interaction layer, hozirgi FAOL rivoj.

**Asosiy qoida:** sifat, barqarorlik, performance va maintainability
tezlikdan ustun.

---

## 14. Development roadmap

### Phase 0 — Foundation ✅ TUGAGAN

- [x] `@buckshot/config`
- [x] `@buckshot/types`
- [x] `@buckshot/schemas`

### Phase 1 — Game engine ✅ TUGAGAN

- [x] `@buckshot/game-core` — applyTurnAction, createGameState,
      startNextRound, RNG (mulberry32), shell loading, 9 item effektlari,
      turn management, round transitions. **35 test o'tdi.**

### Phase 2 — Server ✅ TUGAGAN

- [x] `@buckshot/networking` — Socket.IO event kontraktlari + Zod schemas
- [x] `apps/server` — NestJS gateway, RoomService (in-memory), SessionService,
      TurnTimerService, GameService. Full loop working.

### Phase 3 — UI / Frontend ✅ TUGAGAN

- [x] `@buckshot/ui` — `cn()` utility
- [x] `apps/web` 3D infra: lib/three/, hooks/, stores/, components/three/
- [x] `LobbyPage.tsx` — create / join / ready / host start
- [x] `GamePage.tsx` — 3D scene + HUD + socket listeners + actions
- [x] `DevPreviewPage.tsx` — 5 tab (model / anim / clips / scene / items)
- [x] `StageContainer.tsx` — 16:9 letterbox + fullscreen + landscape lock
- [x] `stores/` — session, game, room, animation-queue
- [x] `hooks/` — use-device, use-quality, use-preload-models,
      use-damped-transform, use-gltf-clip, use-animation-sequencer,
      use-socket-setup
- [x] `App.tsx` — Router: `/` → LobbyPage, `/game` → StageContainer(GamePage),
      `/test` → DevPreviewPage

### Phase 4 — 3D polish 🟡 QISMAN (HOZIRGI BOSQICH)

**Tugagan:**

- [x] `Model.tsx` / `ModelAnimated.tsx` — klonlash fix (SkeletonUtils)
- [x] `GameSceneContent.tsx` — `povSeat` + `players: ScenePlayer[]`
- [x] `Table` split — tableWood, tableGreenMaterial, tableItemRemoverLid,
      rotator ring (procedural), central_rotate_sequence
- [x] `TableLights` — yagona `winnerLight` modeli, 3 rejim
- [x] `HealthCounter` + `ChargeRow` — charge-based HP
- [x] `PlayerMonitor` — `own_health_clounter` modeli + kichik ChargeRow
- [x] `TabletopShotgun` — `lock: boolean` → `useLockAnim`
- [x] Characters — floating heads (welding_mask / gambler / respirator / gas_mask)
- [x] `layout.ts` — `SEATS`, `CENTRAL_ROTATION`, `HEALTH_COUNTER_*`,
      `MONITOR_*`, `healthCounterTransform`, `monitorCounterTransform`,
      `briefcaseTransformForSeat`
- [x] `ItemModel.tsx` — universal dispatch (9 item component: BeerItem,
      CigaretteItem, BurnerPhoneItem, HandsawItem, InverterItem, JammerItem,
      RemoteItem, AdrenalineItem, GlassItem)
- [x] `ItemOnTable.tsx` — hover + click (3D interaction)
- [x] `ShotgunPickup.tsx` — on-table → picked-up → aim → self/opponent
- [x] `GameInteraction.tsx` — itemlar, shotgun, target arealar, "YOU" label
- [x] `inventory.ts` — 4×2 slot koordinatalari (8 slot × 4 seat),
      `inventorySlotWorld`, `targetAreaWorld`, `selfLabelWorld`

**Davom etayotgan / muammoli:**

- [ ] **`ShellMachine`** — 7 fayl (`ShellMachine.tsx`, `ShellLids.tsx`,
      `ShellSectionOne.tsx`, `ShellSectionTwo.tsx`, `ShellChain.tsx`,
      `tracks.ts`, `context.ts`). Godot `move up` 1.8s animatsiyasi.
      **FAOL MUAMMO:** `ShellChain` — 10 vagon nested, `shotgunShell`
      `rotation=[π/2,0,0]`, closed→open flip noto'g'ri. Godot Euler YXZ
      ≠ Three.js XYZ.
- [ ] **`GameInteraction` / 3D input** — `GamePage`ga integratsiya qilinmagan.
      `DevPreviewPage`da sinovdan o'tkazilmoqda.
- [ ] **Buttons** — hozircha `GamePage`da saqlanadi. 3D interaction
      ishlagach olib tashlanadi.
- [ ] **Mouse/swipe** — PC: hover+click; mobile: tap+swipe. Hozircha
      `GameInteraction` raycast bilan ishlaydi (PC). Mobile swipe yo'q.
- [ ] **Item usage 3D** — item ishlatilganda 3D animatsiya (server
      `item_used` event → client animatsiya). Hozircha `ItemModel` faqat
      preview.
- [ ] `Shotgun` (asosiy, table ustidagi emas) — shot animatsiyasi
- [ ] `Briefcase` — open/close (tayyor), item spawn bog'lanishi kerak
- [ ] `ShellDock` (Godot tree: `animator_loading dock fore/rear stock`)
- [ ] `ItemMagnet` — item spawn
- [ ] Audio subsystem to'liq (Phase 5)
- [ ] Post-processing (bloom, vignette — high preset)

### Phase 5 — Polish ⏳ KEYIN

- [ ] Audio to'liq (105 fayl)
- [ ] Death visual, winner lightshow (to'liq)
- [ ] Spectator mode (o'lgan o'yinchi — grey + glitch filter)
- [ ] Round transition animatsiyasi
- [ ] Mobile touch controls (swipe)
- [ ] KTX2 / Draco / LOD
- [ ] Rematch, Kick, Forfeit
- [ ] LAN test (2–4 o'yinchi)
- [ ] Production deploy (Vercel + server)
- [ ] Service Worker (persistent model cache) — `sw.js` tayyor, Caddy
      orqali HTTPS kerak

---

## 15. Hozirgi holat — batafsil

### 15.1. Server ✅

3–4 o'yinchi, real-time, full game loop (`round_1 → round_2 → round_3 →
game_end`), turn timers, session resume, duplicate action protection,
9 item (multiplayer). **In-memory storage.**

**Server-side fix'lar (so'nggi):**

- Shell tugagach — **reload** (round davom etadi, HP 0 bo'lmaguncha).
- `round_end` faqat 1 alive qolganda (`game_end`). Shell tugashi round
  tugatmaydi.
- `beer` — `advanceTurn: true` (navbat o'tadi). Boshqa itemlar — `false`.
- `advanceTurnWithSkips` — shoot va use_item ikkalasida chaqiriladi.
- `shells_reloaded` event — yangi shellar yuklanganda broadcast.
- Turn timeout — har action'da reset.

### 15.2. Frontend `apps/web/src/` — komponentlar

**Pages:**

- `LobbyPage.tsx` — create/join/ready/host start
- `GamePage.tsx` — 3D scene + HUD + socket listeners + turn-gated actions
  (buttons hozircha bor; 3D interaction `GameInteraction` hali
  integratsiya qilinmagan)
- `DevPreviewPage.tsx` — 5 tab, `previewPlayerCount` 2/3/4

**Components (three):**

- `Model.tsx` — `useGLTF` + `scene.clone(true)`
- `ModelAnimated.tsx` — `SkeletonUtils.clone` + `useAnimations`
- `GameSceneContent.tsx`:
  - `povSeat?: SeatId`, `players: readonly ScenePlayer[]`
  - characters, `<Table speed={800} step={-2} />`, `<TableLights turn hasWin />`,
    `HealthCounter`, `PlayerMonitor`, `ShellMachine`
  - `currentSeat`, `isBriefcaseOpen`, `isShellMachineOpen`, `isShotgunLocked`,
    `turnDirection`, `hasWin`, `shellTypes` prop'lari
- `Table.tsx` — tableWood, tableGreenMaterial, tableItemRemoverLid,
  rotator group, procedural rotate (`step` prop, `BASE_Y = 3π/4`)
- `TableLights.tsx` — yagona `winnerLight` modeli, 3 rejim
- `HealthCounter.tsx` + `ChargeRow.tsx` — charge-based HP
- `PlayerMonitor.tsx` — `own_health_clounter` + kichik ChargeRow
- `TabletopShotgun.tsx` — `lock` animatsiya
- `Shotgun.tsx` — procedural pose
- `MuzzleFlash.tsx` — procedural flash
- `MeasureModel.tsx` — Box3 bounds
- `StageContainer.tsx` — 16:9 letterbox
- `CharacterHead.tsx` — floating head per seat
- `ItemModel.tsx` — universal dispatch (9 item component)
- `ItemOnTable.tsx` — hover + click
- `ShotgunPickup.tsx` — pickup/aim animatsiya
- `GameInteraction.tsx` — 3D interaction layer

**Components (items/):**

- `AdrenalineItem.tsx`, `BeerItem.tsx`, `BurnerPhoneItem.tsx`,
  `CigaretteItem.tsx`, `GlassItem.tsx`, `HandsawItem.tsx`,
  `InverterItem.tsx`, `JammerItem.tsx`, `RemoteItem.tsx`
- `Briefcase.tsx` — open/close (pivot fixed in Blender)

**Components (`shell-machine/`):**

```
ShellMachine.tsx      — root, ShellTimeContext provider, useFrame(priority=-1)
ShellLids.tsx         — table hole lids rotate
ShellSectionOne.tsx   — section_one + bridge + carrier_main + poles
ShellSectionTwo.tsx   — section_two + horizontal_plate ×2 + bridge_support
ShellChain.tsx        — nested 10 vagon + shotgunShell child
tracks.ts             — Godot `move up` keyframe'lari
context.ts            — ShellTimeContext / useShellTime()
```

**Stores:**

- `session-store.ts` — persisted: `playerId, roomId, sessionToken, name, pin, isHost`
- `game-store.ts` — `gameState, room, playerId, secretEvents`
- `room-store.ts` — `room, readyPlayerIds`
- `animation-queue.ts` — `queue, current, play, advance, clear`

**Hooks:**

- `use-device.ts`, `use-quality.ts`, `use-preload-models.ts`,
  `use-damped-transform.ts`, `use-gltf-clip.ts`, `use-animation-sequencer.ts`,
  `use-socket-setup.ts`

**lib/three/:**

- `device.ts`, `quality.ts`, `models.ts`, `textures.ts`, `measure.ts`
- `layout.ts` — `SEATS`, `SEAT_ORDER`, `SEATS_FOR_COUNT`, `activeSeats`,
  `seatForPlayerIndex`, `SHOTGUN_AIM`, `CENTRAL_ROTATION`,
  `HEALTH_COUNTER_CENTER`, `HEALTH_COUNTER_CHARGER`, `HEALTH_COUNTER_WORLD`,
  `MONITOR_CENTER`, `MONITOR_WORLD`, `MONITOR_ROTATION`,
  `healthCounterTransform`, `monitorCounterTransform`,
  `BRIEFCASE_PLACEMENT`, `briefcaseTransformForSeat`
- `inventory.ts` — `inventorySlotWorld`, `inventorySlotsForSeat`,
  `targetAreaWorld`, `selfLabelWorld`, `INVENTORY_ITEM_SCALE`
- `cameras.ts` — `CAMERA_POV`, `CAMERA_TABLE_CENTER`, `CAMERA_SHELL_MACHINE`,
  `CAMERA_INVENTORY`, `cameraFocusPlayer`, `cameraStateFor`,
  `SEAT_POSITION_ANGLE`, `SEAT_LOOK_YAW_ADJUST`
- `animations/` — `types.ts`, `easing.ts`, `poses.ts`, `sequences.ts`,
  `mapping.ts`, `clips.ts`, `timeline.ts`
- `lib/audio.ts` — `playSound`, `preloadAudio`
- `lib/uuid.ts` — `uuid()` fallback

### 15.3. Hozirgi FAOL VAZIFALAR (tartib bo'yicha)

1. **`ShellMachine` / `ShellChain`** — closed→open flip noto'g'ri,
   uqlar pastdan chiqmaydi. Godot Euler YXZ ≠ Three.js XYZ, nested
   hierarchy local pivotlar, `shotgunShell`ning `[π/2,0,0]` qo'shimcha
   rotatsiyasi. `gltf-transform inspect` bilan GLB tekshirishga ruxsat
   (faqat inspection).

2. **3D interaction / buttons** — `GameInteraction` `GamePage`ga
   integratsiya qilinishi, keyin buttons olib tashlanishi. PC: mouse
   hover+click; mobile: tap+swipe. Aim jarayonida item ishlatib
   bo'lmaydi. "YOU" label pastda oq harflarda (shoot self uchun).

3. **Item usage 3D** — server `item_used` event → client 3D animatsiya
   (POV va uchinchi shaxs uchun). `ItemModel` allaqachon bor, lekin
   `GamePage`da ishlatilmaydi.

4. **Audio** — shooting sound'lari (live/blank), HP, winner. Minimal
   `lib/audio.ts` bor. To'liq AudioManager keyinroq.

5. **Cleanup** — round transition, winner money (briefcase), item clear.

### 15.4. Muhim texnik qarorlar (tarix)

- **`crypto.randomUUID()`** — HTTP'da ishlamaydi. `lib/uuid.ts` fallback.
- **`GamePage` buttons** — hozircha saqlanadi (shooting ishlaydi).
  3D interaction ishlagach olib tashlanadi.
- **`ShellMachine` reload** — shell tugaganda yangi shellar yuklanadi,
  round davom etadi (HP 0 bo'lmaguncha).
- **`beer`** — `advanceTurn: true` (navbat o'tadi).
- **`item-effects.ts`** — `applyBeer` `advanceTurn: true`; boshqa
  itemlar `false`.
- **`ItemType`** — 9 ta multiplayer item (handcuffs, expired_medicine
  olib tashlangan).
- **`GameConfig`** — `startingHp: 3`, `roundHpProgression: [3, 4, 5]`,
  `shellsPerRound: 10`, `liveRatio: 0.5`, `itemsPerRound: 3`.
- **`RoomConfig`** — `shellsPerRound: number | "random"`,
  `liveRatio: number | "random"`, `itemsPerRound: number | "random" | tuple`.
- **`DEFAULT_ROOM_CONFIG_VALUES`** — `DEFAULT_GAME_CONFIG`dan hosil
  (`types/src/room.ts`). Hardcoded qiymatlar yo'q.
- **`Model.tsx`** — `scene.clone(true)` majburiy.
- **`CameraController`** — `SEAT_POSITION_ANGLE` + `SEAT_LOOK_YAW_ADJUST`
  alohida.
- **`POV`** — `GODOT_PITCH_DEG = -38`, `CAM_HEIGHT = 0.856`,
  `CAM_DIST = 1.419`.
- **`briefcase`** — Blender'da pivot tuzatilgan (lid hinge origin'da),
  `Briefcase.tsx` faqat `rotation.z` (position o'zgarmaydi).
