# AGENTS.md — Buckshot Web Edition

## 0. Bu fayl haqida

Bu fayl — loyihaning yagona haqiqat manbai (single source of truth).
Har bir AI / Codex ish boshlashdan oldin shu faylni to'liq o'qishi shart.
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
- Desktop, Android va iOS braozerlarda ishlash.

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
- **Round 1:** HP = 2 (default), itemlar tarqatilmaydi.
- **Round 2:** HP = 4, har bir shell load'da itemlar tarqatiladi.
- **Round 3:** HP = 5, itemlar yana tarqatiladi.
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
- Default: 6 shell (3 live + 3 blank), lekin host 4..10 gacha
  o'zgartira oladi.
- Live/blank nisbati host tomonidan sozlanadi (default 50/50).
- **Shell tartibi hech qachon clientga to'liq yuborilmaydi** — faqat
  live/blank soni ko'rsatiladi.

---

## 6. Itemlar (to'liq ro'yxat)

### 6.1. Standard itemlar

| Item                 | Effekt                                         |
| -------------------- | ---------------------------------------------- |
| **Beer**             | Joriy shellni chiqaradi (eject), navbat o'tadi |
| **Handcuffs**        | Raqib keyingi navbatini o'tkazib yuboradi      |
| **Hand Saw**         | Keyingi shot **2 damage** (faqat live bilan)   |
| **Magnifying Glass** | Joriy shell turini ko'rsatadi                  |
| **Cigarettes**       | +1 HP (max HP dan oshmaydi)                    |
| **Burner Phone**     | "N-shell: X live, Y blank" ma'lumoti           |
| **Expired Medicine** | 50% +2 HP, 50% -1 HP                           |
| **Adrenaline**       | Raqib itemini o'g'irlab, darhol ishlatadi      |
| **Inverter**         | Joriy shell turini o'zgartiradi (live ↔ blank) |

### 6.2. Multiplayer-exclusive itemlar

| Item       | Effekt                                                                   |
| ---------- | ------------------------------------------------------------------------ |
| **Jammer** | Tanlangan o'yinchi navbatini o'tkazib yuboradi                           |
| **Remote** | Turn order yo'nalishini o'zgartiradi (CW ↔ CCW). 2 o'yinchida ishlamaydi |

> **Muhim:** `Inverter` — shell turini, `Remote` — navbat yo'nalishini.
> Aralashtirmang.

### 6.3. Item distribution

- Round 1: itemlar **yo'q**.
- Round 2: har shell load'da **2 ta** item.
- Round 3: har shell load'da **4 ta** item.
- Itemlar **random** tanlanadi.
- Har o'yinchining inventari cheklangan (default 8 slot).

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
- **Server-side timers**: turn timeout (default 30s).
- **Reconnection**: `playerId` + `sessionToken` orqali. `reconnectTimeoutMs`
  (default 60s).

### 7.2. Room lifecycle

```

create_room → lobby → starting → playing → round_end → playing → … → game_end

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
  shellsPerRound: number; // 4..10
  liveRatio: number; // 0..1
  itemsPerRound: number | "random";
  turnOrder: "clockwise" | "counter-clockwise";
  turnTimeoutMs: number;
}
```

### 7.4. Socket.IO event kontraktlari (qisqa)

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

### 7.5. TurnAction (discriminated union)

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

---

## 8. 3D rendering va camera

### 8.1. Asosiy qoida — "React GLBga buyuradi"

Bu loyihaning **eng muhim texnik prinsipi**:

> 3D modellar **statik GLB** sifatida yuklanadi (model, material, texture —
> React nazorat qiladi). Animatsiyalar **deyarli har doim procedural** —
> `useFrame`, `useRef`, keyframe sampling. Godot'ning GLB klip'lari
> deyarli ishlatilmaydi.

**Sabab** (tajriba bilan tasdiqlangan):

- `table.glb` va boshqa ba'zi GLB klip'lari — **bo'sh stub'lar**
  (duration 0.00s, 1 key). Mixamo skeleton'ga ishora qiladigan bo'sh
  track'lar.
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

### 8.4. Adaptive graphics

- **Low:** 30 FPS target, reduced resolution, minimal post-processing.
- **Medium:** 45–60 FPS, balanced.
- **High:** 60 FPS, full quality.
- `detectDevice()` → `DeviceInfo`, `QUALITY_PRESETS[tier]`.

---

## 9. Audio system

**HOZIRCHA INTEGRATSIYA QILINMAGAN.** 105 ta `.ogg`/`.wav` fayl
`apps/web/public/audio/`da tayyor (SFX + `music/` subfolder).

Kelajakda: `AudioManager`, `MusicController`, `AmbientController`,
`SoundEffectController`, `SpatialAudioController`, `VolumeController`.
Audio gameplay'dan mustaqil.

**Hozircha audio ustida ishlamang** — keyingi bosqich.

---

## 10. Asset management

Barcha assetlar `apps/web/public/` da. Godot `.import` fayllari
**O'CHIRILGAN**.

### 10.1. `models/`

**`models/shell_machine/`** — 12 ta fayl (yangi, hozirgi FAOL VAZIFA):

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
shell_machine.glb           (eski — olib tashlangan, endi 12 ta fayl)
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
```

**`models/items/`**:

```
beer.glb   cigarettes.glb   handsaw.glb   burner_phone.glb
inverter.glb   jammer.glb   briefcase.glb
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
hands.glb, hands_on_table.glb, table.glb, winner_lightshow.glb (4 klip
  har biri — default/default2/default3/default4)
adrenaline.glb (4 klip: track_R_*)
```

**Muhim:** `table.glb`dagi 4 klip — **bo'sh** (duration 0.00s, 1 key).
`shotgun.glb`dagi barrel grow/remove/RESET — `KHR_animation_pointer`
(Three.js ko'rmaydi). `hands.glb`, `hands_on_table.glb`, `winner_lightshow.glb`
— tekshirilmagan, ehtimol bo'sh.

**Qoida:** klip ishlatishdan oldin `gltf-transform inspect` bilan
tekshiring:

```bash
gltf-transform inspect apps/web/public/anim/table.glb --format md | grep -A10 ANIMATIONS
```

Duration 0 yoki keyframes 1 bo'lsa — **procedural** qiling.

### 10.4. Audio

`audio/` — 105 ta `.ogg`/`.wav` (SFX + `music/`). **Hozircha ishlatilmaydi.**

### 10.5. UI

`ui/` — 23 ta `.png` (HUD, screens). **Hozircha ishlatilmaydi** (Lobby/Game
HUD — Tailwind).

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
- **`Model.tsx`** klonlash fix'i — majburiy, usiz bir xil modelni bir necha
  marta ko'rsatib bo'lmaydi.
- **`@buckshot/types` / `schemas` / `game-core` / `networking` / `apps/server`**
  — o'zgartirmang (to'liq ishlaydi, testlangan).
- **`Model.tsx`, `ModelAnimated.tsx`, `Table.tsx`, `TableLights.tsx`,
  `HealthCounter.tsx`, `ChargeRow.tsx`, `PlayerMonitor.tsx`,
  `TabletopShotgun.tsx`** — ishlayotgan komponentlar, sababsiz
  o'zgartirmang.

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
      startNextRound, RNG (mulberry32), shell loading, 11 item effektlari,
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
- [x] `DevPreviewPage.tsx` — 4 tab (model / anim / clips / scene)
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
- [x] `TableLights` — yagona `winnerLight` modeli, 3 rejim (turn spin / pause /
      win blink)
- [x] `HealthCounter` + `ChargeRow` — charge-based HP (TEXTURES.charge PNG),
      remove fade 300ms, add 3× ping 900ms
- [x] `PlayerMonitor` — `own_health_clounter` modeli + kichik ChargeRow
- [x] `TabletopShotgun` — `lock: boolean` → `useLockAnim` (rotation.z 0 ↔ -π/2,
      400ms, easeOutCubic)
- [x] Characters — floating heads (welding_mask / gambler / respirator / gas_mask)
- [x] `layout.ts` — `SEATS`, `CENTRAL_ROTATION`, `HEALTH_COUNTER_*`,
      `MONITOR_*`, `healthCounterTransform`, `monitorCounterTransform`

**Davom etayotgan:**

- [ ] **`ShellMachine`** — 7 fayl (`ShellMachine.tsx`, `ShellLids.tsx`,
      `ShellSectionOne.tsx`, `ShellSectionTwo.tsx`, `ShellChain.tsx`,
      `tracks.ts`, `context.ts`). Godot `move up` 1.8s animatsiyasi —
      keyframe'lar `tracks.ts`da. **FAOL MUAMMO:** `ShellChain` — 10 vagon
      nested, `shotgunShell` `rotation=[π/2,0,0]`, closed→open flip noto'g'ri
      (uqlar pastdan chiqmaydi / bir yo'la rotate bo'ladi). Godot Euler YXZ
      ≠ Three.js XYZ.

**Keyingi (Phase 4 davomi):**

- [ ] `ShellMachine` — `open` prop, `useFrame` priority -1,
      `ShellTimeContext` (t: 0..1.8s). Muammoni tuzatgach, close animatsiya
      avtomatik (t: 1.8→0).
- [ ] `ShellDock` (Godot tree'da `animator_loading dock fore/rear stock`)
- [ ] `ItemMagnet` — item spawn
- [ ] `Shotgun` (asosiy, table ustidagi emas) — shot animatsiyasi
- [ ] `Briefcase` — `briefcase_machine.glb` (item spawn bilan bog'liq)
- [ ] Audio subsystem (Phase 5)
- [ ] Post-processing (bloom, vignette — high preset)

### Phase 5 — Polish ⏳ KEYIN

- [ ] Audio (105 fayl, `AudioManager` va h.k.)
- [ ] Death visual, winner lightshow (to'liq)
- [ ] Spectator mode (o'lgan o'yinchi — grey + glitch filter)
- [ ] Round transition animatsiyasi
- [ ] Mobile touch controls
- [ ] KTX2 / Draco / LOD
- [ ] Rematch, Kick, Forfeit
- [ ] LAN test (2–4 o'yinchi)

---

## 15. Hozirgi holat — batafsil

### 15.1. Server ✅

3–4 o'yinchi, real-time, full game loop (`round_1 → round_2 → round_3 →
game_end`), turn timers, session resume, duplicate action protection,
barcha 11 item. **In-memory storage.**

### 15.2. Frontend `apps/web/src/` — komponentlar

**Pages:**

- `LobbyPage.tsx` — create/join/ready/host start
- `GamePage.tsx` — 3D scene + HUD + socket listeners + turn-gated actions
- `DevPreviewPage.tsx` — 4 tab, `previewPlayerCount` 2/3/4

**Components (three):**

- `Model.tsx` — `useGLTF` + `scene.clone(true)` (klonlash MAJBURIY)
- `ModelAnimated.tsx` — `SkeletonUtils.clone` + `useAnimations(anim, cloned)`
- `GameSceneContent.tsx`:
  - `povSeat?: SeatId` — POV o'yinchi boshini yashiradi
  - `players: readonly ScenePlayer[]` (`seat, hp, maxHp, isCurrent`)
  - characters (heads), `<Table speed={800} step={-2} />`,
    `<TableLights turn hasWin />`, `SEAT_ORDER.map` → `HealthCounter`,
    `PlayerMonitor`, `ShellMachine`
  - Doimiy 4 `HealthCounter` + 4 `PlayerMonitor` (bo'sh seat'lar `active`
    bilan boshqariladi)
- `Table.tsx` — tableWood, tableGreenMaterial, tableItemRemoverLid,
  rotator group (tableRotatorRing + centralRotateSequence), procedural rotate
  (`step` prop, `BASE_Y = 3π/4`)
- `TableLights.tsx` — yagona `winnerLight` modeli, 3 rejim state machine:
  - turn spin (`IDLE_SPIN_SPEED = 0.5`), direction o'zgarganda
    `DIRECTION_PAUSE_MS = 900` pauza
  - hasWin → spin to'xtaydi, opacity hard blink (`WIN_BLINK_SPEED = 4`,
    `MIN = 0.15`, `MAX = 1`); materiallar mount'da `collectMaterials` +
    `clone()` + `transparent = true`
- `HealthCounter.tsx` + `ChargeRow.tsx`:
  - `health_counter.glb` (bo'sh ramka) + `TEXTURES.charge` PNG plane
  - `maxHp` ta charge gorizontal qatorda
  - HP kamayganda oxirgi charge 300ms fade (`EMPTY_OPACITY = 0.1`)
  - HP oshganda 3× ping (900ms, scale + fade in, `Math.abs(Math.sin)`)
- `PlayerMonitor.tsx`:
  - `MODELS.ownHealthCounter`
  - `monitorCounterTransform(seat)`
  - `ChargeRow` kichikroq: `0.32 × 0.58`, gap `0.36`
- `TabletopShotgun.tsx` — `lock: boolean` → `useLockAnim(ref, lock)` (custom
  hook, `rotation.z` 0 ↔ `-π/2`, 400ms, easeOutCubic, `BASE_Y = 3π/4`)
- `Shotgun.tsx` — procedural pose (idle/aim-self/aim-opponent/recoil)
- `MuzzleFlash.tsx` — procedural flash
- `MeasureModel.tsx` — Box3 bounds
- `StageContainer.tsx` — 16:9 letterbox + fullscreen + landscape lock

**Components (`shell-machine/`):**

```
ShellMachine.tsx      — root (group pos=[0,0.85,0.065] rot=[0,π,0]),
                        ShellTimeContext provider, useFrame(priority=-1)
ShellLids.tsx         — table hole lids rotate 0–0.3s (rotation.z: 0→π/2)
ShellSectionOne.tsx   — section_one + bridge + carrier_main + poles
ShellSectionTwo.tsx   — section_two + horizontal_plate ×2 + bridge_support
ShellChain.tsx        — nested 10 vagon (0=first, 1..8=middle, 9=last),
                        shotgunShell child (rot=[π/2,0,0])
tracks.ts             — Godot `move up` keyframe'lari + sampleNum()
context.ts            — ShellTimeContext / useShellTime()
```

**FAOL MUAMMO** — `ShellChain`: closed→open flip noto'g'ri, uqlar pastdan
chiqmaydi. Sabab: Godot Euler YXZ ≠ Three.js XYZ, nested hierarchy local
pivotlar, `shotgunShell`ning `[π/2,0,0]` qo'shimcha rotatsiyasi. Batafsil
— 14-bo'lim Phase 4 va quyidagi Codex prompti.

**Stores:**

- `session-store.ts` — persisted: `playerId, roomId, sessionToken, name, pin, isHost`
- `game-store.ts` — `gameState, room, playerId, secretEvents`
- `room-store.ts` — `room, readyPlayerIds`
- `animation-queue.ts` — `queue, current, play, advance, clear`

**Hooks:**

- `use-device.ts` — memoized `detectDevice()`
- `use-quality.ts` — `QUALITY_PRESETS[tier]`
- `use-preload-models.ts` — `useGLTF.preload`
- `use-damped-transform.ts` — damped pos+rot
- `use-gltf-clip.ts` — `useAnimations` + clip
- `use-animation-sequencer.ts` — frame loop for queue
- `use-socket-setup.ts` — App-level: connect, session resume, server events → stores

**lib/three/:**

- `device.ts` — `detectDevice() → DeviceInfo { tier, isMobile, isTouch, cores }`
- `quality.ts` — `QUALITY_PRESETS (low/medium/high)`
- `models.ts` — `MODELS` const (12 shell machine + tabletop + characters + …)
- `textures.ts` — `TEXTURES` const (`charge`, `displayRounds`, …)
- `measure.ts` — `measureObject(scene) → ModelBounds`
- `layout.ts`:
  - `SCENE_SCALE = 0.1`, `TABLE_RADIUS = 1.13`, `TABLE_TOP_Y = 0.054`
  - `SEATS[N/E/S/W]` — `position`, `camera`, `rotationY`
    (N=π/2, E=-π, S=π/2, W=0)
  - `SEAT_ORDER`, `SEATS_FOR_COUNT`, `activeSeats`, `seatForPlayerIndex`
  - `SHOTGUN_AIM`
  - `CENTRAL_ROTATION` (health counter uchun): N=π, E=-π/2, S=0, W=π/2
  - `HEALTH_COUNTER_CENTER` (original `-3.14`, `-Math.PI` xato edi),
    `HEALTH_COUNTER_CHARGER`, `HEALTH_COUNTER_WORLD`
  - `MONITOR_CENTER`, `MONITOR_WORLD`, `MONITOR_ROTATION` (N=-π/2, E=π, S=π/2, W=0)
  - `healthCounterTransform(seat)`, `monitorCounterTransform(seat)` —
    `placeAt()` orqali (natural center rotate + desired world ÷ SCENE_SCALE)
  - `BRIEFCASE_PLACEMENT`
- `animations/types.ts` — `Vec3`, `Pose`, `AnimationStep`
- `animations/easing.ts` — `damp()`
- `animations/poses.ts` — `SHOTGUN_POSES`
- `animations/sequences.ts` — `SHOOT_SELF_SEQUENCE`, `SHOOT_OPPONENT_SEQUENCE`
- `animations/mapping.ts` — `mapEventsToSteps(PublicEvent[]) → AnimationStep[]`
- `animations/clips.ts` — `CLIPS` manifest

### 15.3. Kontseptual komponentlar (hali qilinmagan)

`ShellMachine`dan keyin rejalashtirilgan:

- `ShellDock` (Godot tree: `animator_loading dock fore stock / rear stock`)
- `ItemMagnet` — item spawn (`item spawn global parent`)
- `Briefcase` — `briefcase_machine.glb`
- `Shotgun` (table ustidagi, asosiy) — aim, shot, recoil
- `SpectatorMode` — grey + glitch filter

### 15.4. Hozirgi FAOL VAZIFA

**`ShellMachine` — `ShellChain` rotatsiyasini tuzatish.**

- 10 ta vagon nested (`segment0` → `segment1` → … → `segment8`).
  Aslida: 0=first (`sequence_first.glb`), 1..8=middle
  (`sequence_middle.glb`), 9=last (`sequence_last.glb`).
- Har vagon `shotgunShell` `rotation=[π/2,0,0]` bilan tik → yotiq (rail).
- Godot `move up` 1.8s — keyframe'lar `tracks.ts`da.
- Muammo: closed→open flip noto'g'ri (pastdan chiqmaydi, bir yo'la rotate).
- Sabab izlanmoqda: Godot Euler **YXZ** ≠ Three.js **XYZ**; nested hierarchy
  local pivotlar; `shotgunShell`ning qo'shimcha rotatsiyasi.
- `gltf-transform inspect` bilan GLB tekshirishga ruxsat (faqat inspection,
  fayllarni o'zgartirmaslik).
