# Buckshot Web: holat

## Bajarilgan
1. Server: shell tartibi yashirildi, ready check, turn timer olib tashlandi
2. Sync: waiting n/n, 60s yuklash / 30s disconnect, kick, host almashishi
3. Assetlar: manifest + Cache Storage + sw.js
4-5. GamePage, gateway va sahna komponentlari bo'lindi
6. Bitta `Shotgun.tsx` (4 ta glb qism, pump)
7. Anchor'lar (stol, qo'l, POV), `RotatorArms.tsx`, blank otishdan keyingi server xatosi

## Keyingi ishlar
1. Stage 7 ni haqiqiy modellar bilan dev/game sahifada sinash (qurol va arm pozitsiyalari)
2. Props'larni tozalash (`shotgunLocked`/`isShotgunLocked` takrori, ishlatilmagan `isBriefcaseOpen`)
3. PC va mobile boshqaruvi, aim sync (socket event), 3D "You"
4. Animatsiyalar: pick up, drop, aim, shot (qo'shildi, sinovda); reload qoldi
5. Kamera focus/zoom va DevPreview sozlash paneli (DevPreviewPage'ni bo'lish)
6. Shell machine, 9 ta item
7. Keyin: split screen, public room, LAN ro'yxati, release (asset manbalari, LICENSE)

## Boshqaruv (kelishilgan)
- PC: mouse bilan aim, character ustiga bosish = otish
- Mobile: W <-> S <-> E swipe, pastga swipe = o'zim; faqat nishon yoki "You" ustiga tap = otish

## Qoidalar
- Qo'lda sozlangan position/rotation/animatsiya qiymatlari so'ramasdan o'zgartirilmaydi
- Shell ko'rsatish 3s, turn timer yo'q

## Qayerda sozlanadi
- Stol: `GameSceneContent.tsx` dagi `tableAnchor`
- Qo'l / POV: `ShotgunAnchors.tsx` (`HELD*`, `POV*`)
- Arm'lar: `RotatorArms.tsx`
- Animatsiya vaqtlari: `use-shotgun-motion.ts`, `Shotgun.tsx` (`PUMP`)

## Ma'lum muammolar
- PIN urinishlariga limit yo'q
- `/api/status` ochilmaydi (Socket.IO `/api` ni egallagan)
- Tugagan o'yinlarning room/session'lari xotirada qolishi mumkin
