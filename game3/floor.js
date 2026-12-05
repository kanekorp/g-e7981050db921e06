/* Floor is lava (stage 'floor', screen #floor, stateF). Sits between level 2 and the boss: L2 celebrate -> startFloor() -> floor celebrate -> startBoss().
   Settings live in L_FLOOR_CFG (index.html). Controls as level 1: Left/Right walk, Up hops up and forward the way he faces (safe-hop picker),
   Space does nothing here. */
const L_FLOOR_POSES = { stand: 'Zacky_stand.png', walk: 'Zacky_walking.png', jump: 'Zacky_jump.png' };   // no blaster on this level
const stateF = { t: 0, phase: 'tip', finished: false, spot: 0, safe: null, hops: 0, lavaY: 900, bounce: null, falls: 0, fallStreak: 0, needTip: false, gems: 0, tipOn: false, tipAt: 0 };
const worldF = document.getElementById('worldF');
const floorBgEl = document.getElementById('floorBg');

function addImgF(src, x, y, w, h, cls, z) {
  var i = document.createElement('img'); i.src = src; i.alt = ''; i.draggable = false; i.className = 'abs ' + (cls || '');
  i.style.cssText = 'left:' + x + 'px;top:' + y + 'px;' + (w ? 'width:' + w + 'px;' : '') + (h ? 'height:' + h + 'px;' : '') + 'z-index:' + (z || 3);
  worldF.appendChild(i); return i;
}
let doorFEl = null, pupFEl = null, lavaFEl = null, hudF = null;
const gemFEls = [], tipFEl = document.getElementById('tipF');
(function buildFloor() {
  floorBgEl.style.backgroundImage = "url('" + L_FLOOR_CFG.bg + "')";
  floorBgEl.style.filter = L_FLOOR_CFG.bgFilter || '';
  var d = L_FLOOR_CFG.door, fin = L_FLOOR_CFG.spots[L_FLOOR_CFG.spots.length - 1];
  doorFEl = addImgF('exit_door.png', d.x - Math.round(d.h * 324 / 300) / 2, fin.y + 4 - d.h, null, d.h, 'doorF', 2);   // always open
  L_FLOOR_CFG.spots.forEach(function (sp) {
    var a = sp.art; var e = addImgF(a.src, sp.x + a.dx, sp.y + a.dy, a.w, a.h, 'spotF', 4); e.setAttribute('data-spot', sp.id);
  });
  lavaFEl = document.createElement('div'); lavaFEl.id = 'lavaF';           // flowing lava floor: two reused wave strips drifting against each other
  lavaFEl.innerHTML = '<img class="w2" src="lava_wave_plain.png" alt="" draggable="false"><img class="w1" src="lava_wave_plain.png" alt="" draggable="false">';
  worldF.appendChild(lavaFEl);
  L_FLOOR_CFG.gems.forEach(function (g) { gemFEls.push(addImgF('gem.png', g.x - 27, g.y - 32, 54, null, 'gemF', 7)); });
  hudF = ZackyShared.gemHud(document.getElementById('hudF'), L_FLOOR_CFG.gems.length, 'gem.png');
  // Biscuit's tip: pictures only (Up keycap + a hop-forward arrow), no words. A CSS bubble: friend_speech.png has words on it
  tipFEl.innerHTML = '<span class="keycap" aria-hidden="true">&uarr;</span>' +
    '<svg viewBox="0 0 150 100" aria-hidden="true"><path d="M14 86 Q60 -10 116 62" fill="none" stroke="#ff8a00" stroke-width="12" stroke-linecap="round"/>' +
    '<path d="M98 66 L132 78 L124 42 Z" fill="#ff8a00" stroke="#ff8a00" stroke-width="6" stroke-linejoin="round"/></svg>';
  tipFEl.setAttribute('data-tip', 'hop');
  tipFEl.style.left = (L_FLOOR_CFG.biscuitX - 20) + 'px';
  tipFEl.style.top = (L_FLOOR_CFG.spots[0].y - L_FLOOR_CFG.biscuitH - 170) + 'px';
  pupFEl = addImgF('friendly_character.png', L_FLOOR_CFG.biscuitX - Math.round(L_FLOOR_CFG.biscuitH * 334 / 480) / 2, L_FLOOR_CFG.spots[0].y + 6 - L_FLOOR_CFG.biscuitH, null, L_FLOOR_CFG.biscuitH, 'pupF', 5);
})();
/* ─── lava: rises from lavaStartY to the cap over lavaRiseS, then pauses for good ─── */
const LAVA_DRAW_UP = 30;                                                     // the wave crests are drawn this far above the touch line
function lavaCapF() {                                                        // the cap never comes within 80px of the lowest safe-spot top
  var lowest = Math.max.apply(null, L_FLOOR_CFG.spots.map(function (q) { return q.y; }));
  return Math.max(L_FLOOR_CFG.lavaCapY, lowest + 80);
}
function lavaAtF(t) {
  var k = Math.min(1, Math.max(0, t / L_FLOOR_CFG.lavaRiseS)), y0 = L_FLOOR_CFG.lavaStartY, y1 = lavaCapF();
  k = k * k * (3 - 2 * k);                                                   // gentle start and stop
  return y0 + (y1 - y0) * k;
}
function renderLavaF() { lavaFEl.style.transform = 'translateY(' + (stateF.lavaY - LAVA_DRAW_UP).toFixed(1) + 'px)'; }

/* ─── soft bounce: touching lava (or any fall) hops him back to the last spot he stood on. A fixed path with a fixed end: no fail, never left in the lava ─── */
function safeLandingF() {
  var sf = stateF.safe || { x: L_FLOOR_CFG.spawnX, spot: 0 }, sp = L_FLOOR_CFG.spots[sf.spot] || L_FLOOR_CFG.spots[0];
  var lo = sp.x + HALF_W, hi = sp.x + sp.w - HALF_W;                          // land with his whole body on the spot
  var x = lo <= hi ? Math.min(hi, Math.max(lo, sf.x)) : sp.x + sp.w / 2;
  return { x: x, y: sp.y, spot: L_FLOOR_CFG.spots.indexOf(sp) };
}
function startBounceF() {
  var to = safeLandingF();
  stateF.bounce = { t: 0, dur: L_FLOOR_CFG.bounceS, arc: L_FLOOR_CFG.bounceArc, x0: player.x, y0: player.y, x1: to.x, y1: to.y, spot: to.spot };
  stateF.falls++;
  stateF.fallStreak = (stateF.fallStreak || 0) + 1;
  if (stateF.fallStreak >= 2) stateF.needTip = true;                         // two falls in a row: Biscuit's Up tip again after this bounce lands
  player.vx = 0; player.vy = 0; player.hopVx = 0; player.hopFwd = false; player.jumpBuffer = 0; player.onGround = false;
  if (!walkSfx.paused) walkSfx.pause();
  playBoing(); sfx(document.getElementById('whoopsSfx'), 0.55); sfx(hissSfx, 0.2);
}
function stepBounceF(dt) {
  var b = stateF.bounce, flying = ZackyShared.stepBounce(b, dt, player);
  player.face = b.x1 >= b.x0 ? 1 : -1;
  player.pose = flying ? curPoses.jump : curPoses.stand;
  if (!zackyEl.src.endsWith(player.pose)) zackyEl.src = player.pose;
  if (!flying) {
    player.onGround = true; player.vy = 0; player.face = 1; player.jumpBuffer = 0; player.coyote = 0;
    stateF.spot = b.spot; stateF.safe = { x: b.x1, y: b.y1, spot: b.spot }; stateF.bounce = null;
    if (stateF.needTip) remindTipF();                                        // bounce landing is not a 'safe landing'; it can show the tip
  }
}
/* ─── gems (optional) and Biscuit's tip ─── */
function updateGemsF() {
  L_FLOOR_CFG.gems.forEach(function (g, i) {
    var el = gemFEls[i];
    if (el.style.display === 'none') return;
    if (Math.abs(player.x - g.x) < L_FLOOR_CFG.gemReach && g.y > player.y - GEM_HEAD - 20 && g.y < player.y) {
      el.style.display = 'none'; stateF.gems++; hudF.set(stateF.gems); sfx(gemSfx, 0.7);
    }
  });
}
function showTipF(on) { stateF.tipOn = !!on; tipFEl.classList.toggle('on', stateF.tipOn); if (on) stateF.tipAt = stateF.t; }
function remindTipF() {                                                      // same picture tip, same 1s lock and 5s show as the opening
  if (stateF.finished) return;
  stateF.needTip = false; stateF.fallStreak = 0;
  showTipF(true); sfx(biscuitVoice, 0.8);
  stateF.phase = 'tip';
}
function atDoorF() {                                                         // standing on the finish ledge, close to the door
  return stateF.spot === L_FLOOR_CFG.spots.length - 1 && player.onGround && Math.abs(player.x - L_FLOOR_CFG.door.x) < L_FLOOR_CFG.door.reach;
}

/* ─── safe-hop picker (level 1's idea, on this level's safe spots) ─── */
function spotUnderF(x, y) {                                                  // index of the spot whose top he stands on, or -1
  var s = L_FLOOR_CFG.spots;
  for (var i = 0; i < s.length; i++) if (Math.abs(y - s[i].y) < 1 && ZackyShared.overPlatform(x, HALF_W, s[i].x, s[i].w)) return i;
  return -1;
}
function hopLandingF(x0, y0, dir, dist) {                                    // where an Up hop of this length lands: same physics as updatePlayerF, stepped ahead
  var x = x0, y = y0, vy = -JUMP_V, vx = dir * dist / HOP_FWD.airS, dt = 1 / 120, s = L_FLOOR_CFG.spots;
  for (var i = 0; i < 600; i++) {
    var prevY = y;
    x = Math.min(STAGE_W - HALF_W - 12, Math.max(HALF_W + 12, x + vx * dt));
    vy = Math.min(MAX_FALL, vy + GRAVITY * dt); y += vy * dt;
    if (vy >= 0) {
      var land = null, idx = -1;
      for (var k = 0; k < s.length; k++) if (ZackyShared.overPlatform(x, HALF_W, s[k].x, s[k].w) && prevY <= s[k].y + 0.01 && y >= s[k].y && (land === null || s[k].y < land)) { land = s[k].y; idx = k; }
      if (land !== null) return { x: x, y: land, spot: idx };
      if (y >= stateF.lavaY) return { x: x, y: y, spot: -1 };
    }
  }
  return { x: x, y: y, spot: -1 };
}
function hopDistF(dir) {                                                     // first try that lands on a spot further along (the next piece of furniture); else one that stays on a spot
  var from = spotUnderF(player.x, player.y), tries = L_FLOOR_CFG.hopTries, stay = null;
  for (var i = 0; i < tries.length; i++) {
    var l = hopLandingF(player.x, player.y, dir, tries[i]);
    if (l.spot < 0) continue;
    if (from < 0 || (l.spot - from) * dir > 0) return tries[i];
    if (stay === null) stay = tries[i];
  }
  return stay !== null ? stay : L_FLOOR_CFG.hopDist;
}

/* ─── movement ─── */
function updatePlayerF(dt) {
  var dir = (keys['ArrowRight'] ? 1 : 0) - (keys['ArrowLeft'] ? 1 : 0), s = L_FLOOR_CFG.spots;
  player.vx = dir * walkSpeed;
  if (dir) player.face = dir;
  if (ZackyShared.stepJump(player, dt)) {
    player.hopVx = player.hopFwd ? player.face * hopDistF(player.face) / HOP_FWD.airS : 0;
    player.vy = -JUMP_V; player.onGround = false; player.hopFwd = false; stateF.hops++; sfx(jumpSfx, 0.5);
  }
  if (!dir && player.hopVx && !player.onGround) player.vx = player.hopVx;   // arrows still steer in the air; with none held the hop drifts forward
  var prevY = player.y;
  player.x = Math.min(STAGE_W - HALF_W - 12, Math.max(HALF_W + 12, player.x + player.vx * dt));
  player.vy = Math.min(MAX_FALL, player.vy + GRAVITY * dt);
  player.y += player.vy * dt;
  var land = null, idx = -1;
  if (player.vy >= 0) {
    for (var k = 0; k < s.length; k++) if (ZackyShared.overPlatform(player.x, HALF_W, s[k].x, s[k].w) && prevY <= s[k].y + 0.01 && player.y >= s[k].y && (land === null || s[k].y < land)) { land = s[k].y; idx = k; }
  }
  if (land !== null) {
    var fromAir = !player.onGround;
    player.y = land; player.vy = 0; player.onGround = true; player.hopVx = 0;
    stateF.spot = idx; stateF.safe = { x: player.x, y: land, spot: idx };
    if (fromAir) { stateF.fallStreak = 0; stateF.needTip = false; }           // a hop or drop onto a spot resets the two-fall count
  } else if (player.vy !== 0) player.onGround = false;
  if (player.y >= stateF.lavaY) { startBounceF(); return; }                 // feet in the lava: soft bounce
  var moving = dir !== 0 && player.onGround;
  var pose = !player.onGround ? curPoses.jump : (moving && Math.floor(player.walkT / 0.15) % 2 === 0 ? curPoses.walk : curPoses.stand);
  player.walkT += moving ? dt : 0;
  if (!zackyEl.src.endsWith(pose)) zackyEl.src = pose;
  player.pose = pose;
  if (moving && audioUnlocked) { if (walkSfx.paused) { walkSfx.volume = 0.5; walkSfx.play().catch(function () {}); } }
  else if (!walkSfx.paused) walkSfx.pause();
}

function resetFloor() {
  var s0 = L_FLOOR_CFG.spots[0];
  stateF.t = 0; stateF.phase = 'tip'; stateF.finished = false; stateF.gems = 0; stateF.tipAt = 0; stateF.spot = 0; stateF.hops = 0; stateF.bounce = null; stateF.falls = 0; stateF.fallStreak = 0; stateF.needTip = false; stateF.lavaT = 0;
  stateF.lavaY = lavaAtF(0); renderLavaF();
  stateF.safe = { x: L_FLOOR_CFG.spawnX, y: s0.y, spot: 0 };
  player.x = L_FLOOR_CFG.spawnX; player.y = s0.y; player.vx = 0; player.vy = 0; player.onGround = true; player.face = 1;
  player.jumpBuffer = 0; player.coyote = 0; player.walkT = 0; player.invuln = 0; player.hopFwd = false; player.hopVx = 0;
  for (var k in keys) delete keys[k];
  zackyEl.style.opacity = ''; zackyEl.classList.remove('blink', 'stumbleB');
  curPoses = L_FLOOR_POSES; zackyEl.src = curPoses.stand; player.pose = curPoses.stand;
  walkSfx.pause();
  gemFEls.forEach(function (e) { e.style.display = ''; }); hudF.set(0);
  showTipF(true); sfx(biscuitVoice, 0.8);                                    // tip first: controls wait tipUnlockS
  setTimeout(function () { if (stage === 'floor' && !stateF.finished) playMusic(levelMusic); }, L_FLOOR_CFG.musicDelayMs);
  renderZacky();
}
function startFloor() {
  walkSfx.pause();
  showScreen('floor', function () {
    mountZacky('floor');
    setRig([], L_FLOOR_POSES, L_FLOOR_CFG.walkSpeed);
    resetFloor();
  });
}
function fillGemRowF() {                                                     // one gem per gem on the celebrate screen: bright if collected, grey if missed
  var row = document.getElementById('gemRowF'); row.innerHTML = '';
  for (var i = 0; i < L_FLOOR_CFG.gems.length; i++) { var im = document.createElement('img'); im.src = 'gem.png'; im.alt = ''; if (i >= stateF.gems) im.className = 'miss'; row.appendChild(im); }
}
function finishFloor() {                                                     // the door: jingle + cheer, he steps in, then the celebrate screen (Enter -> the boss)
  if (stateF.finished) return;
  stateF.finished = true; stateF.phase = 'done'; showTipF(false);
  walkSfx.pause(); stopMusic();
  sfx(completeSfx, 0.8); sfx(document.getElementById('cheerSfx'), 0.7);
  fillGemRowF();
  player.vx = 0; player.vy = 0; player.pose = 'Zacky_climb.png'; zackyEl.src = 'Zacky_climb.png';
  setTimeout(function () { zackyEl.style.opacity = '0'; }, 250);
  setTimeout(function () { showScreen('floorDone', function () { lockDiscreteInput(); }); }, 350);   // a tap right on arrival waits out the 360ms lock
}
function floorKey(key, isRepeat) {
  if (stateF.phase !== 'play') return;                                       // tip showing or level over: keys wait
  if (ZackyShared.isJumpKey(key)) { ZackyShared.pressJump(player); player.hopFwd = true; if (stateF.tipOn) showTipF(false); }   // Up: hop up and forward the way he faces
  // Space and Enter: nothing on this level (no blaster); Down: nothing
}
function floorFrame(dt) {
  stateF.t += dt;
  if (!stateF.finished) { stateF.lavaT += dt; stateF.lavaY = lavaAtF(stateF.lavaT); }   // the lava flows from the start (also during the tip), then pauses at the cap
  if (stateF.phase === 'tip' && stateF.t - stateF.tipAt >= L_FLOOR_CFG.tipUnlockS) stateF.phase = 'play';   // the tip has been up ~1s: controls unlock
  if (stateF.tipOn && stateF.t - stateF.tipAt >= L_FLOOR_CFG.tipShowS) showTipF(false);
  if (stateF.phase === 'play') {
    if (stateF.bounce) stepBounceF(dt);
    else { updatePlayerF(dt); if (!stateF.bounce) { updateGemsF(); if (atDoorF()) finishFloor(); } }
  }
  else if (!walkSfx.paused) walkSfx.pause();
  renderLavaF();
  renderZacky();
}
