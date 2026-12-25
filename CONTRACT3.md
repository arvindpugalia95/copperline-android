# Copperline, third part: a bigger, more real Ashgar mode

Read CONTRACT.md and CONTRACT2.md first; axes, state S, module contracts, test method and the action-movie rule (no blood, no wounds) still hold. This file wins where they differ. Version 1.0.10 is saved in /tmp/src_1010 for comparison.

The player asked for: more muscular hero, blue suit, a cape with real physics, far more real destruction, more real controls with auto-aim on people, cars and enemies, more real world, better graphics. Take your time and aim high: judge your own pictures hard, at phone size and close up, and do several rounds.

## Originality (binding)
Ashgar stays our own character. A blue suit and a cape are common to many heroes; he must still never be mistaken for a known one. So: DEEP blue suit (midnight to peacock blue) crossed by glowing ember seams, bare arms or bare bronze forearms and face, flame-shaped bronze crest, burning amber eyes, burning core glowing through the chest. The cape is ASH: charcoal to smoke grey, uneven torn hem that smoulders with small ember edges, hung from one heavy bronze shoulder clasp across to the other side. Never a red or yellow cape, no red or yellow trunks, belt or boots, no letter, shield, symbol or emblem on the chest, no slicked hair or curl, no fist-forward flying pose. Do not write any existing hero's name in any file.

## Whole-frame budget in this mode
200 draw calls, 480k triangles with shadows, at most 4 ms of JS per frame on this machine at the worst moment (average under 1 ms). No allocation in per-frame code where avoidable. One hitch-free prime step for new shaders. dt can be 0.05: everything must stay stable. Nothing may become NaN.

## Ownership. Edit only your own files
- Hero artist: `src/titan.js`, `test/titan/`.
- City artist: `src/wreck.js`, `src/city.js`, `test/city/`.
- Combat artist: `src/traffic.js` (new), `src/crowd.js`, `src/army.js`, `test/army/`, `test/crowd/`.
- UI artist: `src/input.js`, `src/hud.js`, `src/index.html`, `src/audio.js`, `test/ui/`.
- Lead: `src/titanplayer.js`, `src/titanmode.js`, `src/view.js`, `src/main.js`, `src/env.js`.
`node build.mjs` writes dist/ for everyone: for your own tests bundle to your own out file. Never kill processes you did not start (no pkill by name).

## Hero
- Body: 2.06 m, heroic V shape: thick neck and traps, wide shoulders, big chest, clear lats, abs, arms with biceps/triceps/forearm shapes, strong quads and calves. Muscles must read in the silhouette and in the light from 6 m behind, where the camera sits. Suit follows the muscles like tight fabric with fine weave and light folds at the joints, not armor plates. Soft contrast in shade: he must never turn into a black blob (add a little rim light and a brighter blue in the shade).
- Muscle flex: small swelling of biceps, chest and shoulders in punches, lifts and slams.
- Cape: real cloth, simulated on the CPU (position based, fixed small steps, about 9 x 14 points), pinned at the shoulders, collides with back, arms, legs and the ground (`S.floorY` is the ground height below him), blown by his own speed and by wind: hangs and sways when he stands, billows when he hovers, streams and flutters fast in boost, whips up on landing and in the slam, is thrown by the clap. Never through the body, never stretched like rubber, resets cleanly on teleport. Smooth normals, two-sided light, some light shining through at sunset, thin enough not to hide him from the camera behind: narrow it when he hovers so shoulders, arms and legs still read. It casts a shadow. 1 draw call plus shadow.
- Same API. New optional field in S: `lookAt` (Vector3 or null, world position of the locked target): turn head and eyes to it when no beam is on.
- At most 30k triangles, 6 draw calls with shadows.

## City: destruction
- Before a collapse: damage that shows. Craters reveal real depth: room behind the wall with floor slabs, ceiling edge, broken partition, hanging bars; windows around a hit burst with falling glass; cracks spread; at low hp facade parts drop, dust runs from cracks, fire and smoke stand in holes.
- Collapse that depends on the cause: hit low, it drops from the base with the storeys pancaking one after another; hit high on one side, the top breaks off, tilts and slides away while the lower part stays standing as a ruin; towers buckle in the middle. Let the collapse run floor by floor with bursts of dust and glass from each storey, big recognisable pieces of facade with window grids, furniture-sized bits, a rolling dust front along the street, and a tail of falling scraps. A partly broken building should be a possible final state.
- Pieces and debris land on the ground and on the rubble with weight: bounce, slide, come to rest, no floating or endless sliding. Heaps look like broken concrete: slabs, blocks, bars, dust, fires that go out.
- Cars: dents or crumpled shape when hit, glass out, burning then burnt. Bodies push each other.
- Dust must look like dust, not like discs: soft where it meets walls and ground. The lead's `view.js` provides `U.depthT` (scene depth texture from the last frame, may be null), `U.depthOn` (0 or 1), `U.res` (vec2, pixels) and `U.nf` (vec2 near, far) in `env.js` uniforms for soft edges. Work well without it too. Dust in front of the camera within 10 m must thin out so that the player still sees the hero.
- New: `wreck.cars(p,r,out)` fills `out` with parked cars and vans within r that can be hit or grabbed, as reused `{x,y,z,r,ref}` records, returns the count. Fast: called 10 times a second with r up to 70. `wreck.spawnCar(...)` returns the body so that a caller can set vel and w.
- Improve the look of streets and buildings where it is cheap: wetter or glossier window reflections of the sunset, dirt, edge wear, lit rooms, road markings.
- Limits: 14 extra draw calls, 90k extra triangles with shadows in the worst moment.

## Combat artist: streets that live
- `createTraffic(scene,city,hooks)` returns `{list,update(dt,S,camPos),hitSphere(x,y,z,r,power,dx,dy,dz),hitRay(o,d,len,dmg),chill(o,d,range,cos,dt),nearest(p,dir,range),panic(p,r),clear(),meshes}`. 16 to 22 moving civilian cars, taxis of our own design, vans and a bus or two on `city.streets`: keep right, follow distance, slow at crossings, turn, headlights and brake lights, wheels that turn, body that leans and dips. They swerve, brake or flee when things explode, hoot, crash into rubble, drivers jump out and run (use `hooks.eject(x,y,z)`). Hit by anything they become `city.wreck` bodies through `wreck.spawnCar` with the right velocity and colour. Spawn and vanish out of sight, 60 to 170 m away. `list` entries: `{pos,vel,yaw,r,alive,type}`. `hitSphere` returns how many were hit, `hitRay` `{t,e}` or null. `hooks`: `{sfx,eject,down(e),spark,boom}`. Reuse car geometry and textures you already have where you can. At most 8 draw calls, 50k triangles with shadows; use a far version.
- `crowd.js` is yours now: more natural walk and idle, some talk, look up, film him with phones, sit; run away with arms and head down, stumble, take cover behind cars, help each other up. Ragdolls with weight, sensible joint limits and settling. Different builds and clothes, no two neighbours alike. Keep the API used in `titanmode.js`; add `eject(x,y,z)` (one more running person at that spot) and `list` entries with `pos` and `alive`.
- `army.js`: fix close-up looks (car window pillars, dark helicopter), less garbage per frame, keep hp and API.

## UI artist
- Lock marker: `hud.update({lock:{x,y,r,kind:'person'|'car'|'foe',hp:0..1|undefined,k:0..1}})`: x,y in CSS pixels, r half-size in pixels, k fades in. Our own shape: heat brackets that close round the target, different for the three kinds, small, clear on bright and dark. `lock:null` hides it.
- Settings: "Auto-aim": Off, Light, Strong (key `aim`: 0, 1, 2; default 2). Also "Flight": Easy or Heavy (key `fly`: 'easy'|'heavy'; default 'easy').
- Feel: touch look with light smoothing and a response curve (slow finger is precise, quick flick turns far), no dead first pixels, equal at every frame rate; left stick follows the thumb when it leaves the ring; a double tap on Boost keeps boosting until tapped again (`I.swing` stays true); buttons react within one frame and show it. Pad: proper dead zone and curve, faster turn when held at the edge. New fields: `I.lookActive` (bool, the player is turning the camera now) and `I.lookMag` (0..1).
- Audio: collapse in layers over its whole length (groan, cracks per storey, roar, tail of falling bits), glass that differs per hit, debris clatter, car crash, horns, tyre screech, cape flutter `cape(0..1)` loop, deeper beam hum and impact, sonic boom with an echo from the city, distance filtering. New names: `horn`, `skid`, `crash`, `debris`, `storey`, `lock` (soft tick, very quiet), `capeSnap`.

## Report
Short: what changed in the API, numbers measured, weaknesses you know. Say plainly what was not checked.
