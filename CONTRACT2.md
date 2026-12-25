# Copperline, second part: "Ashgar" mode. Read CONTRACT.md too; its rules, axes, budget, test method and originality rule all still hold.

New playable character **Ashgar**, our own solar giant: 2.06 m, broad, dark bronze armor-like skin plates with glowing orange seams and a burning core in the chest, short crest of flame-shaped bronze plates instead of hair, bare glowing amber eyes, NO cape, NO blue or red suit, NO letter or emblem on the chest, NO logo of any kind. A trail of embers when he flies fast. He must not resemble any existing superhero in colour, silhouette, symbol, name or signature pose. Do not write the name of any existing hero in any file.
Fourth game mode `titan`: fly over Port Emberly and break it. Everything can be destroyed: buildings collapse, cars are lifted, thrown and explode, street props fly, pedestrians and armed units are knocked flying. **Action-movie style: no blood, no gore, no wounds, nobody is cut apart.** Hit people tumble as ragdolls.
Phone: OnePlus 10R, 60 fps. In this mode Calder and the Ropers are hidden, so their budget is free. Whole-frame limit 190 draw calls and 420k triangles including shadows.

## State S of Ashgar (written by the lead's src/titanplayer.js, read-only for others)
`pos` Vector3 hip centre, 1.08 above the soles when standing; `vel`; `yaw`; `pitch` body pitch when flying (radians, + = nose up); `bank` roll into turns (+ = right); `mode`: 'ground'|'hover'|'boost'|'slam'; `speed`; `moveX,moveZ`; `charge` 0..1 crouch before a take-off blast; `takeT` seconds since take-off; `landT`,`landV`; `act` null or `{id:'punchL'|'punchR'|'upper'|'clap'|'lift'|'throw',t,dur,hitT}`; `beam` 0..1 eye beams on; `breath` 0..1 freezing breath on; `aim` Vector3 unit direction he looks and shoots at; `carry` bool (car held over the head or in front when flying); `hurtT`; `hp` 0..100; `dead`; `time`.

## Module contracts
### src/titan.js (hero artist) `createTitan(scene)` returns
`{root,update(dt,S),eyes(L,R) world positions,hand(side,out),mouth(out),setVisible(b)}`.
### src/city.js additions (city artist): `city.wreck`
- `lots`: array of `{id,x0,x1,z0,z1,h,hp,hp0,dead}`, one per building (all its setback tiers, cornices, signs, roof props, fire escapes belong to it), plus structures (bridges, cranes, promenade pieces, sheds) as their own lots.
- `hit(x,y,z,nx,ny,nz,r,dmg)`: damage where something struck a wall or roof: jagged crater decal with a dark broken interior look, radius r (0.4 to 5), flying chunks and dust, lot.hp reduced; at 0 the building collapses. Returns the lot or null.
- `burn(x,y,z,nx,ny,nz,r)`: glowing then black scorch mark (eye beam trail, called up to 60 times a second; merge close ones).
- `collapse(lot,dx,dz)`: the whole building sinks and leans in the direction, breaks up with floors of dust and falling slabs, in 2.5-5 s, and leaves a rubble heap; collision boxes disappear (rubble gets low boxes); its props go too. Several can fall at the same time. Neighbours touched by a falling one take damage.
- `blast(x,y,z,r,power,dx,dy,dz)`: every prop in radius is thrown: cars and vans become physics bodies, trees, lamps, benches, crates, containers, tanks, AC units break off and tumble or shatter. Returns `{cars,props}`.
- `grab(pos,dir,range)` returns a body handle for the nearest car, van, container or crate, or null; `carry(h,pos,quat)` every frame while held; `throwBody(h,vel)`.
- `bodies`: active physics bodies `{pos,vel,quat,kind,r,hp,held,burning}`. `spawnCar(x,y,z,yaw,tint)` is used by the army for wrecks.
- `update(dt,hooks)`: hooks `{boom(pos,r,kind) explosion wanted at pos,thud(pos,v),collapse(lot,phase:'start'|'mid'|'end'),dust(pos,size,n)}`. A car that hits something faster than 13 m/s explodes (boom) and leaves a burnt wreck.
- `reset()` repairs everything at once (used when leaving the mode or restarting).
`near()` and `ray()` must stay correct and fast after changes. The other modes must look and cost the same as before when nothing is broken.
### src/army.js (combat artist) `createArmy(scene,city,hooks)` returns
`{list,setLevel(n),update(dt,S),hitSphere(x,y,z,r,dmg,dx,dy,dz,kind),hitRay(o,d,len,dmg),chill(o,d,range,cos,dt),nearest(p,dir,range),alive(),clear()}`
- Levels 0-5: 1 police cars (invented livery: cream and green, amber lights) with 2 armed units each that get out and shoot; 2 more plus attack drones; 3 helicopter; 4 tanks; 5 a giant walking robot, 14 m tall, slow, with a clear warning before each blow. Always spawned out of sight 90-160 m away, driving on real streets (`city.streets` if present, otherwise free cells found with near()), max 26 enemies.
- `hitSphere` returns how many were hit; kind 'punch','slam','clap','car','boom','dash','fall'. `hitRay` damages the nearest along a ray, returns `{t,e}` or null. `chill` slows and then freezes (blue-white, stiff; a frozen one shatters into ice chunks when hit).
- Enemy: `{type,pos,hp,alive,frozen}`. People ragdoll, vehicles explode, helicopter spirals down (use hooks.boom on impact), robot falls over.
- hooks: `{hurt(dmg,dx,dz),sfx(name,vol,pos),spark(p,n),dust(p,n),boom(p,r,kind),down(e),tracer(a,b)}`.
### src/crowd.js (lead): pedestrians.
### Controls, screens, sound (ui artist)
- input: new held field `zip` and pressed field `reelP`. New contexts `'titanAir'`, `'titanGround'`. Mapping for Ashgar: RT (`swing`) boost; LT (`zip` held) eye beams; A (`jump` held, `jumpP`) take off, rise; B (`dive` held, `dodgeP`) sink, land; X (`attackP`) punch; Y (`heavyP`) slam in the air, thunder clap on the ground; LB (`trick` held) freezing breath; RB (`reelP`) grab or throw a car. Touch: all eight reachable with the right thumb and index finger in both sizes (up to 8 buttons allowed here), the two sticks as before, and beams can be held while the camera turns.
- hud: fourth menu ticket, id `titan`, name "Ashgar", line "Fly, burn, break the city", best "Most damage". In play: health, alert level 1-5 (own pictogram: small bells or lanterns, not stars), damage counter in "crowns" (invented money, format 1,250,000), beam heat ring round the reticle, crosshair in the middle `d.cross={hot,heat}`, combo of destruction. Data keys: `alert`,`damage`,`heat`,`carry`. The menu must still fit both sizes. Controls page gets a second tab for Ashgar.
- audio: new names: boom, bigBoom, sonic, takeoff, heroLand, glass, crumble, collapse, clapWave, freeze, shatter, gun, cannon, robotStep, robotHorn, carHit, throw, panic (non-verbal crowd gasp and shouts, short, not distressing). Loops called every frame: `beam(0..1)`, `breath(0..1)`, `flight(speed)`, `rotor(dist,on)`, `siren(dist,on)`, `fire(0..1)`. `music('titan')`: heavy, slow, original.
