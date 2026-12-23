# Summer's World

แหล่งเรียนรู้และเกมสนุกสำหรับ Summer (5 ขวบ) — a tiny family web platform for kids age 5+.

- Stack: pure `HTML / CSS / JavaScript` (no build step, no framework)
- UX goals: big buttons, forgiving interactions, English-first with Thai hints
- Last updated: 2026-12-03
- Look: the kids' side is one 3D voxel island world (Three.js) — Summer, in his yellow racing suit, walks to each activity

## Quick start

- Local: open `index.html` in any browser (3D needs internet for Three.js from jsdelivr; pages fall back gracefully offline, and the notice goes away by itself if a slow connection catches up)
- GitHub Pages (optional): serve the repo root (users can land on `home.html` → redirects to `index.html`)

## Games & activities

| Page | What it is | Status |
|------|------------|--------|
| `index.html` + `island.js` | 🏝️ 3D island home. `index.html` = page shell (start screen, CSS, buttons); `island.js` = the whole 3D island as one ES module (layout & PLACES, tile grid, rides, river, houses, sky train, sky/weather, cards, update loop, auto-quality, debug hooks `window.__island`). Fantasy village look from `fantasy-look.js`: soft terrain with rock cliffs, beach + sea, low-poly trees, every house its own body + roof, river with 3 waterfalls, 🛝 slide, 🎈 balloon, 🍄 bouncy mushrooms, lighthouse, sky tram, day/night + weather + festivals; walk/tap Summer to a building to enter each activity | ✅ Ready |
| `menu.html` | Classic card menu (all pages + parent tools); badges show ✨3D / 🏝️ island-theme pages | ✅ Ready |
| `24_question.html` | ✨3D picnic — roll the big die, a topic chest opens with a conversation question; 🇹🇭/🇬🇧 toggle, progress saved | ✅ Ready |
| `robot_game.html` | ✨3D robot workshop — 4 levels Noob/Pro/Hacker/God (5–12 parts), endless random colours (tap a part to recolour or restyle), lessons per part | ✅ Ready |
| `knowledge.html` | ✨3D word museum — tap exhibits to hear Thai + English and earn stars (6 topics), counting-block add/subtract | ✅ Ready |
| `thai_money.html` | ✨3D coin museum (1/2/5/10 baht, flip to hear) + quiz | ✅ Ready |
| `pay_money.html` | ✨3D shop — pay a cat shopkeeper with coins, get change back | ✅ Ready |
| `color_mix.html` | ✨3D colour pot — 4 modes: primaries, tints/shades (white/black), multi-drop mixing, colour quiz | ✅ Ready |
| `gravity.html` | ✨3D space — Earth/Moon drop test, rocket, jump, 🔭 night-sky planetarium (Thai constellations), 🪐 solar-system tour Sun → Neptune | ✅ Ready |
| `one_line.html` | ✍️ One Line — Arcade cabinet 13 (v3.25.1; floor-kit GAMES id 'oneline') — draw ONE stroke through every dot, never lift the finger; moves only to the dot next door, slide back to undo; 60 levels in 4 tiers: 4 hand shapes + 56 generated (backbite random paths, diagonals from Medium, so each has an answer that 💡 reveals); dots on uneven gaps + wobble, faint tracks = allowed moves, some decoy tracks dropped/added; progress in floor-kit save → oneLine, best = levels done | ✅ Ready |
| `world_defender.html` | 🛡️ World Defender — Arcade cabinet 16 (v3.31; floor-kit GAMES id 'defender') — dusk town defence: jelly aliens float down (pip, blob, zig-zag, mama splits in two, armoured tank), the soldier auto-aims and shoots up, slide ◀ ▶ / drag; 🏗️ build button → tap the ground anywhere (v3.31.2, up to 6, ≥58 px apart) to place 🔫 blaster / 💥 cannon / ❄️ frost turrets with 🪙 from aliens, upgrade to Lv 3 or sell; a landing alien costs a town 🛡️ shield; mothership every 5th wave. Select screen: 30 soldiers (5 kinds × 6: scout fast, heavy +2 shields, engineer cheaper turrets, sniper +30% damage, medic heals) + the 15 guns of fk.WEAPONS; save floor-kit → defender; hook window.__defender | ✅ Ready |
| `farm_kid.html` | ✨3D ฟาร์มฝึกคิด — 5 โรงนา = 5 หมวด (250 ข้อ), ตอบทีละ 5 ข้อ ตอบถูกพืชงอกในแปลง, เก็บดาวสูงสุด | ✅ Ready |
| `satit_exam.html` | ฝึกสอบสาธิต — 6 หมวด: ตรรกะ (โดมิโน+อนุกรม), มิติสัมพันธ์ (บล็อก+คลี่ลูกเต๋า), วิทย์-คณิต (25 ข้อ), ภาษา-ฟัง (TTS 4 เรื่อง), ภาษาไทย, พร้อมสอบ + ลากเส้น 8 แบบ — 🧊 บล็อก/คลี่ลูกเต๋า, 🁫 โดมิโน และ ✏️ ลากเส้น เป็น 3D (หมุนดู, นับแต้มให้ดู, พับกล่อง, รูปที่วาดลุกขึ้นเป็น 3D) | ✅ Ready |
| `sa_ra.html` | ✨3D โรงงานต่อคำ — บล็อกพยัญชนะ + บล็อกสระ (อา อิ อี อุ อู เอ แอ โอ ไอ) บินไปวางตำแหน่งจริงแล้วรวมเป็นคำ, ฟังสะกด, เกม 10 ข้อ | ✅ Ready |
| `clock_game.html` | ✨3D หอนาฬิกา (นกกาเหว่าออกมาเมื่อตอบถูก) — อ่านเข็มนาฬิกา เต็มชั่วโมง/ครึ่งชั่วโมง 3 โหมด 10 ข้อ/รอบ | ✅ Ready |
| `math_2digit.html` | ✨3D บวกลบสองหลัก — base-10 blocks ย้าย/หายให้เห็น (🟦=10 🔴=1) visual aid, 3 โหมด (บวก/ลบ/ผสม), 3 ระดับ, 10 ข้อ/รอบ | ✅ Ready |
| `chinese.html` | ✨3D ถนนโคมไฟ — แตะโคมฟังเสียงจีน (Traditional Chinese), ตัวเลขมีจุดให้นับ, ทดสอบ 10 ข้อ | ✅ Ready |
| `homework.html` | ✨3D homework room (prep for Grade 1) — first item: English speech practice on a stage: 👂 listen (karaoke), 🗣️ repeat, 🎭 perform + record. Homework list lives in `homework-data.js` | ✅ Ready |
| `rewards.html` | ✨3D treasure room — parents give stars (behind a sum gate) with a reason, stars fill the jar, chests open at goals | ✅ Ready |
| `lift.html` | ✨3D lift — first screen of a new visit: What's New popup, walk into the lift, pick a floor (1 houses · 2 arcade); What's New lists the latest changes first | ✅ Ready |
| `arcade.html` | ✨Floor 2 — the Arcade: every game as an arcade cabinet in a left / right carousel (swipe, ◀ ▶, dots, arrow keys); shows best scores, speaks the game's name; tap / ▶ to play. Games come back here with 🕹️ ออก (`?from=<id>` reopens on that game) | ✅ Ready |
| `maze.html` | ✨3D Arcade game — Grade-1 sum → dress a robot (head, body, arms, legs, colour — 15 each) → joystick walk through a random maze that grows each time | ✅ Ready |
| `runner.html` | ✨3D Arcade game — Grade-1 sum → choose an outfit (suit, hat, back, shoes — 15 each) → jump over block monsters | ✅ Ready |
| `space.html` | ✨3D Arcade game — Grade-1 sum → build a spaceship (nose, wings, engine, colour — 15 each) → joystick dodge and shoot meteors | ✅ Ready |
| `sub.html` | ✨3D Arcade game — Grade-1 sum → build a submarine (windscreen, body, wings, wing propellers, boost pipes, colour — 15 each) → dive looking straight ahead, joystick up/down/left/right, dodge sea animals (🚀 boost, 📡 sonar, ⚪ pearls); 8 bumps and it sinks → tap 🏊 to swim up to the island | ✅ Ready |
| `stem_electric.html` | 💡 STEM street — flat toy-board page: a circuit (batteries ±, main switch, light / fan / bell in parallel, electricity flowing), 🔍 what conducts? (8 things in the gap), 🚦 traffic light with a car | ✅ Ready |
| `stem_gears.html` | ⚙️ STEM street — turn a crank or motor; tap a gear to change size (teeth ratio = speed), 🐘 lever (slide the fulcrum to lift an elephant), 🪝 one vs two pulleys with an effort meter | ✅ Ready |
| `stem_water.html` | 💧 STEM street — valve → pipe → water wheel → tank (drain plug), 🌡️ drag the thermometer: ice / water / boiling + steam, 🦆 float or sink (8 things) | ✅ Ready |
| `stem_weather.html` | 🌦️ STEM street — sun / clouds / wind sliders make sun, rain, rainbow, snow, wind (windmill, trees, thermometer); 🔄 water cycle in 4 taps | ✅ Ready |
| `stem_sound.html` | 🔊 STEM street — live oscilloscope (every sound goes through one AnalyserNode): hold-to-play tone with pitch + loudness sliders, xylophone, big/small drums, plucked strings (Karplus–Strong) | ✅ Ready |
| `stem-kit.js` / `stem.css` | Shared bits for the STEM pages: top bar (back, EN/ไทย voice, sound), `Stem.say(en, th)`, synth tones, SVG + drag helpers; cream toy-board look | ✅ Ready |
| `neon-look.js` | v3.24 cyberpunk neon-city look for the island (classic script → `window.NeonLook(THREE, kit)`): `fl.terrain` height field (wet street map + glow map, concrete-panel cliffs with glowing seams), `fl.sea` harbour, `fl.trees` (light pylons, blossom trees, antenna trees, planters), `fl.house(g, p, o)` = one of 24 BODIES + one of 24 ROOFS + a neon name sign (HOUSE_STYLE in island.js gives every place its own pair), `fl.prop`, `fl.cart` (hover car), `fl.lanternPost`, `fl.skyline()` (towers, billboards, flying cars), `fl.setNight(k)` brightens every neon material at night. Default theme. |
| `fantasy-look.js` | The v3.21–3.23 painted fantasy-village look, kept as the spare theme (`window.FantasyLook`). island.js picks the look at start: `localStorage['summerWorld.theme']` = `'fantasy'` → this file, otherwise neon-look.js; the 🎨 sky button swaps and reloads. Theme-specific bits in island.js branch on `NEON` (paintGroundNeon / paintGroundFantasy, HOUSE_STYLE_NEON / HOUSE_STYLE_FANTASY, ST colours for the sky train, bridges, lighthouse, railings, sky colours). |
| `town-look.js` | Realistic look for the island and houses (ES module): pitched / hipped / barn roofs with clay tiles, framed windows, doors, instanced round trees + pines, grass tufts, flowers, puffy clouds, floating rock + islets, rippling water, waterfall; `look.bake(group)` merges still parts into one mesh per material so phones draw far less | ✅ Ready |
| `space-look.js` | Shared realistic look for the flying games (blaster, space, sky): bloom glow, painted-metal hulls with panel lines, nebula backdrop, rocky asteroids, textured planets, fiery explosions. All textures are drawn in code. Drops the glow pass by itself on slow phones. Daylight pages pass `{ env: false, threshold: 2.2 }` | ✅ Ready |
| `blaster.html` | ✨3D Arcade game — Grade-1 sum → build a fighter (nose, wings, engine, gun, colour — 15 each) → original side-scrolling shooter: the gun fires by itself, joystick flies anywhere, shoot space bugs / UFOs / asteroids / jellies in open space (no ground), ⚡ orbs power up (double → triple → buddy bot → bubble shield), 💥 clears the screen, a boss ends each stage (5 planets, each with its own nebula colours); realistic look from space-look.js | ✅ Ready |
| `sky.html` | ✨3D Arcade game — Grade-1 sum → build a plane (nose, wings, engine, gun, colour — 15 each) → original top-view shooter flying up the screen over sea / islands / forest / city; auto-fire, joystick; pick-ups ⚡ gun, 🛡️ spinning shields, 🔦 long beam, 💣 wide bombs; adaptive difficulty (skill rises while you do well, drops when hit: more / faster enemies); iron-whale boss each stage | ✅ Ready |
| `neon.html` | ✨3D Arcade game — Grade-1 sum → build a light bike (body, wheels, light trail, helmet topper, colour — 15 each) → pick a mode: 🎨 Paint (easiest — no crashing, paint more floor than a friend in 60 s, ⭐ paints a big circle) · 🛣️ Straight road (easy — five lanes, ◀ ▶ slide, 🦘 jump light walls, ⭐ stars, a new stage every 420 m) · 🔲 Square arena (hard — every bike leaves a wall of light, ◀ ▶ turn, ⚡ boost, win when all rivals crash, up to 5 rivals); 3 hearts; minimap; best scores `neon_paint` / `neon_road` / `neon` | ✅ Ready |
| `astro.html` | ✨3D Arcade game — Grade-1 sum → dress an original astronaut (suit colour, helmet, wings, jet flame, badge — 15 each) → 3·2·1 lift-off with a shout, jetpack flight up from the launch pad through sky, clouds, high sky, space and deep space, past the Moon and planets; joystick ◀ ▶ slide (▲ faster ▼ slower), 🚀 dash (can't be hurt), ⭐ / 🛡️ bubble / ❤️; 3 hearts; best `astro` | ✅ Ready |
| `truck.html` | ✨3D Arcade game — Grade-1 sum → garage (body, colour, wheels, exhaust, race track — 15 each; tracks = desert / snow / jungle / city / volcano × day / sunset / night) → race 3 rival monster trucks: crush old cars, backflip off ramps, nitro, horn, and 2 maths arches (drive through the right answer); trophies and last truck saved | ✅ Ready |
| `mrbeast_lab.html` | Beast Lab Scanner — แคตตาล็อก MrBeast Lab Swarms 486 ตัว (ข้อมูล `mrbeast/catalog.json` + ภาพ `mrbeast/img/`), ค้นหา/กรอง, เดาจากสีรูปถ่าย, ติ๊กตัวที่มีแล้ว — 🏝️ ธีมเกาะ | ✅ Ready |

## For parents

| Page | What it is | Status |
|------|------------|--------|
| `school_dashboard.html` | Compare schools (charts, fees, notes) — เก็บไว้เป็นข้อมูลอ้างอิง | ✅ Ready |
| `rp-prep-for-summer.html` | เตรียมลูกสอบ PRE ACP อัสสัมชัญ — RP / Viva / สัมภาษณ์ / แนวข้อสอบ / Checklist (6 tabs) | ✅ Ready |

## Repo notes

- Island performance (v3.23): `island.js` picks a quality level by itself (GFX: sharpness → shadow refresh → shadow map size), remembers it in `localStorage['summerWorld.gfx']`, steps back up when the device is fast; shadows are redrawn every 2nd frame, and the island draws 30 fps when idle. Debug in the console: `__island.perf()` (draw calls, triangles per object), `__island.bench(30)` (ms per frame), `__island.gfx(level)`.

- `home.html` is a simple redirect to `index.html` (handy for some hosting setups).
- When world-kit.js or floor-kit.js changes, bump the `?v=` on their script tags in every page (phones keep old copies cached otherwise).
- Games share `floor-kit.js` (`GAMES` is the Arcade list, `FLOORS` what the lift offers): maths gate, the part picker (15 options per part, the row scrolls sideways), the round joystick (`fk.joystick`, pointer capture so holding never sticks) and the 15 shared colours (`fk.COLORS`), plus the voice: `fk.say(en, th)` speaks English by default, and the EN / ไทย button at the top of every floor switches to Thai (saved as `voice`).
- Shared 3D files: `world-kit.js` (Three.js helpers: Summer avatar, stage, coins, confetti, sound/TTS; soft-edged boxes `kit.roundGeo`, code-drawn surfaces `kit.tex` / `kit.surface` (wood, plaster, brick, roof tiles, stone, rock, bark, grass…), `kit.rock` floating base, `kit.tree`; `createStage({ dress: true })` = blue sky + `kit.dress(scene)` gives grass / soil / wood real grain and everything else a soft painted grain, used by every floor-1 activity), `world-theme.css` (UI for full-3D pages), `world-shell.js` (adds the island top bar + small 3D backdrop to text/quiz pages: satit_exam, mrbeast_lab).
