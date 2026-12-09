// FINAL V1 — THREE-SCREEN AUDIO-REACTIVE VJ
// p5.js 2.3.4 + p5.mapper v3 + p5.sound 0.4.2

// 01 — MAIN PARAMETERS
const W = 1200, H = 800; // Fixed canvas: keeps saved maps consistent.
const SW = 340, SH = 220; // Side artwork size before mapping.
const CW = 440, CH = 260; // Center artwork size before mapping.
const SONG_FILE = 'song.mp3'; // Change this to your music filename.
const LOAD_SAVED_MAP = false; // Set true after putting map.json beside this file.
const BASS_LOW = 35, BASS_HIGH = 180; // Hz: kick and deep bass.
const MID_LOW = 180, MID_HIGH = 2500; // Hz: vocals and instruments.
const HIGH_LOW = 2500, HIGH_HIGH = 10000; // Hz: cymbals and bright sounds.
const TUNNEL_RINGS = 24; // More rings = denser tunnel.
const TUNNEL_SPOKES = 40; // More spokes = denser radial grid.
const TUNNEL_SPEED = 0.09; // Base forward speed, even without music.
const BASS_SPEED = 0.32; // Extra tunnel speed at full bass.
const STRIPE_GAP = 7; // Smaller gap = more vertical stripes.
const STRIPE_WAVE = 6; // Maximum sideways wave displacement in pixels.
const SKULL_COLS = 25, SKULL_ROWS = 23; // Binary grid resolution.
const SKULL_MIN_ALPHA = 30; // Visibility without treble (0–255).
const SKULL_MAX_ALPHA = 255; // Visibility at maximum treble.
const SMOOTHING = 0.12; // Smaller = softer audio changes (0–1).

// 02 — VARIABLES
let pMapper, quadL, quadC, quadR;
let song, fft, amp, referencePhoto, nyuMask;
let bassLevel = 0, midLevel = 0, trebleLevel = 0, volumeLevel = 0;
let tunnelPhase = 0, stripePhase = 0;
let photoMode = false, blackout = false, ready = false;
let panel, statusText, meterText, manual, bassSlider, midSlider, highSlider;
let layoutBeforePhoto, layoutBeforeBlack; // Keep separate calibration presets.

// 03 — SETUP
function setup() {
  pixelDensity(1); // Reduce GPU work.
  createCanvas(W, H, WEBGL).id('vjCanvas'); // WEBGL for mapping, 2D for artwork.
  frameRate(30);
  pMapper = createProjectionMapper(this);
  quadL = pMapper.createQuadMap(SW, SH, 12, 8);
  quadC = pMapper.createQuadMap(CW, CH, 12, 8);
  quadR = pMapper.createQuadMap(SW, SH, 12, 8);
  pMapper.moveAll(); // Drag surfaces or their four corners.
  setLayout(false);
  if (LOAD_SAVED_MAP) pMapper.load('map.json');
  createNYUMask();
  createControls();
  loadAssets(); // Do not block the visuals while loading audio.
}

async function loadAssets() {
  try { referencePhoto = await loadImage('reference.webp'); }
  catch (error) { console.warn('Optional reference photo missing.', error); }
  try {
    song = await loadSound(SONG_FILE);
    fft = new p5.FFT(512); // p5.sound v2: 512 frequency bins.
    amp = new p5.Amplitude(0.8); // Overall loudness meter.
    song.connect(fft);
    song.connect(amp);
    ready = true;
    statusText.html('Music ready. Press PLAY.');
  } catch (error) {
    statusText.html('Add song.mp3, or use MANUAL TEST.');
    console.warn(error);
  }
}

// 04 — DRAW LOOP
function draw() {
  updateAudio();
  let dt = min(deltaTime / 1000, 0.05); // Seconds, capped after a slow frame.
  tunnelPhase = (tunnelPhase + dt * (TUNNEL_SPEED + bassLevel * BASS_SPEED)) % 1;
  stripePhase = (stripePhase + dt * (0.65 + midLevel * 1.1)) % TWO_PI;
  background(0); // Always black outside the mapped surfaces.
  if (!blackout) {
    if (photoMode && referencePhoto) drawPhoto();
    quadL.displaySketch(drawLeft, 0, 0, SW, SH);
    quadC.displaySketch(drawCenter, 0, 0, CW, CH);
    quadR.displaySketch(drawRight, 0, 0, SW, SH);
  }
  if (frameCount % 6 === 0) {
    meterText.html(`BASS ${bassLevel.toFixed(2)} | MID ${midLevel.toFixed(2)} | HIGH ${trebleLevel.toFixed(2)} | VOL ${volumeLevel.toFixed(2)}`);
  }
}

// 05 — MAPPING PRESETS
function setQuad(quad, corners) {
  // Corners are [x,y] from top-left of the main canvas, clockwise.
  let data = quad.toJSON(); // Keep the library's original mesh indices.
  let ids = [quad.TL, quad.TR, quad.BR, quad.BL];
  data.x = corners[0][0] - W / 2; // Convert to WEBGL coordinates.
  data.y = corners[0][1] - H / 2;
  for (let point of data.points) {
    let i = ids.indexOf(point.i);
    if (i < 0) continue;
    point.x = corners[i][0] - corners[0][0];
    point.y = corners[i][1] - corners[0][1];
  }
  quad.load(data); // Apply the four new corners and update the mesh.
}

function setLayout(photo) {
  if (photo) {
    // Approximate screen corners from your CONTENT photo (1200 x 800).
    setQuad(quadL, [[246,385],[373,385],[373,472],[246,473]]);
    setQuad(quadC, [[515,376],[683,376],[683,461],[515,461]]);
    setQuad(quadR, [[825,381],[958,381],[958,470],[825,470]]);
  } else {
    // Large black-background preview; freely draggable in calibration mode.
    setQuad(quadL, [[28,290],[350,290],[350,510],[28,510]]);
    setQuad(quadC, [[380,270],[820,270],[820,530],[380,530]]);
    setQuad(quadR, [[850,290],[1172,290],[1172,510],[850,510]]);
  }
}

function togglePhoto() {
  // Save each layout separately so switching does not erase your calibration.
  let quads = [quadL, quadC, quadR];
  if (!photoMode) layoutBeforePhoto = quads.map(q => q.toJSON());
  else layoutBeforeBlack = quads.map(q => q.toJSON());
  photoMode = !photoMode;
  let saved = photoMode ? layoutBeforeBlack : layoutBeforePhoto;
  if (saved) quads.forEach((q,i) => q.load(saved[i]));
  else setLayout(photoMode);
}

function drawPhoto() {
  push();
  translate(0, 0, -1); // Put the photo behind the projection textures.
  imageMode(CORNER);
  tint(255, 205); // Photo brightness; 255 = original.
  image(referencePhoto, -W/2, -H/2, W, H);
  pop();
}

// 06 — AUDIO ANALYSIS (same FFT method as your previous VJ)
function updateAudio() {
  let b = 0, m = 0, h = 0, v = 0;
  if (manual.checked()) {
    b = Number(bassSlider.value()) / 100;
    m = Number(midSlider.value()) / 100;
    h = Number(highSlider.value()) / 100;
    v = (b + m + h) / 3;
  } else if (ready && song.isPlaying()) {
    let spectrum = fft.analyze();
    b = getBandEnergy(spectrum, BASS_LOW, BASS_HIGH);
    m = getBandEnergy(spectrum, MID_LOW, MID_HIGH);
    h = getBandEnergy(spectrum, HIGH_LOW, HIGH_HIGH);
    v = constrain(amp.getLevel() / 0.18, 0, 1); // Lower 0.18 = more sensitive.
  }
  bassLevel = lerp(bassLevel, b, SMOOTHING);
  midLevel = lerp(midLevel, m, SMOOTHING);
  trebleLevel = lerp(trebleLevel, h, SMOOTHING);
  volumeLevel = lerp(volumeLevel, v, SMOOTHING);
}

function getBandEnergy(spectrum, lowHz, highHz) {
  let nyquist = getAudioContext().sampleRate / 2; // Highest measurable Hz.
  let lo = constrain(floor(lowHz / nyquist * spectrum.length), 0, spectrum.length-1);
  let hi = constrain(ceil(highHz / nyquist * spectrum.length), lo, spectrum.length-1);
  let sum = 0;
  for (let i = lo; i <= hi; i++) sum += spectrum[i];
  let avg = sum / (hi - lo + 1); // Average energy in this band.
  let db = 20 * Math.log10(avg + 0.000001); // Convert amplitude to dB.
  return constrain(map(db, -100, -10, 0, 1), 0, 1); // Adjust dB range for sensitivity.
}

// 07 — CENTER SCREEN (back to front)
function drawCenter(pg) {
  pg.background(0);
  drawTunnel(pg);
  drawSkull(pg);
  drawFrame(pg, CW, CH);
}

// 08 — INFINITE TUNNEL (bass controls forward speed)
function drawTunnel(pg) {
  pg.push();
  pg.translate(CW/2, CH/2);
  pg.noFill();
  pg.strokeWeight(0.85); // Thin white wireframe.
  let outer = sqrt(CW*CW + CH*CH) / 2;
  for (let i = 0; i < TUNNEL_SPOKES; i++) {
    let a = TWO_PI * i / TUNNEL_SPOKES;
    pg.stroke(255, 65);
    pg.line(cos(a)*8, sin(a)*8, cos(a)*outer, sin(a)*outer);
  }
  for (let i = 0; i < TUNNEL_RINGS; i++) {
    let z = (i / TUNNEL_RINGS + tunnelPhase) % 1;
    let radius = 8 * pow(outer / 8, z); // Exponential spacing creates depth.
    let fade = sin(PI * z); // Fade in/out at the ends; no abrupt flash.
    pg.stroke(255, 25 + 105 * fade);
    pg.circle(0, 0, radius * 2);
  }
  pg.pop();
}

// 09 — ASCII SKULL (treble controls opacity)
function drawSkull(pg) {
  let step = min(CW * 0.57 / SKULL_COLS, CH * 0.86 / SKULL_ROWS);
  let alpha = lerp(SKULL_MIN_ALPHA, SKULL_MAX_ALPHA, trebleLevel);
  pg.push();
  pg.textFont('monospace');
  pg.textAlign(CENTER, CENTER);
  pg.textSize(step * 1.05); // Digit size relative to each grid cell.
  pg.noStroke();
  pg.fill(57, 255, 20, alpha); // Neon green; alpha is the fourth value.
  for (let row = 0; row < SKULL_ROWS; row++) {
    for (let col = 0; col < SKULL_COLS; col++) {
      let x = map(col, 0, SKULL_COLS-1, -1, 1);
      let y = map(row, 0, SKULL_ROWS-1, -1, 1);
      if (!insideSkull(x,y)) continue;
      // Stable pseudo-random digits; change slowly rather than every frame.
      let digit = (floor(noise(col*0.71, row*0.81, floor(millis()/650)*0.63)*100) % 2);
      pg.text(digit, CW/2 + (col-(SKULL_COLS-1)/2)*step,
                     CH/2 + (row-(SKULL_ROWS-1)/2)*step);
    }
  }
  pg.pop();
}

function insideSkull(x, y) {
  // Build a skull from ellipses and cut out the eyes, nose and teeth.
  let head = x*x/0.91 + pow((y+0.22)/0.76, 2) < 1;
  let jaw = abs(x) < 0.55 && y > 0.13 && y < 0.88;
  let leftEye = pow((x+0.38)/0.25,2) + pow((y+0.05)/0.22,2) < 1;
  let rightEye = pow((x-0.38)/0.25,2) + pow((y+0.05)/0.22,2) < 1;
  let nose = y > 0.12 && y < 0.40 && abs(x) < 0.05 + (y-0.12)*0.33;
  let mouth = y > 0.59 && y < 0.70 && abs(x) < 0.49;
  let teeth = y >= 0.48 && y < 0.87 && abs(x) < 0.49 && abs(sin(x*20)) < 0.25;
  return (head || jaw) && !(leftEye || rightEye || nose || mouth || teeth);
}

// 10 — NYU MASK (draw once; used only to sample letter shape)
function createNYUMask() {
  nyuMask = createGraphics(SW, SH);
  nyuMask.pixelDensity(1);
  nyuMask.background(0);
  nyuMask.fill(255);
  nyuMask.noStroke();
  nyuMask.textFont('sans-serif');
  nyuMask.textStyle(BOLD);
  nyuMask.textSize(SH * 0.77);
  let scaleX = min(1, SW * 0.91 / nyuMask.textWidth('NYU'));
  nyuMask.translate(SW/2, SH/2);
  nyuMask.scale(scaleX, 1);
  nyuMask.textAlign(CENTER, CENTER);
  nyuMask.text('NYU', 0, 0);
  nyuMask.loadPixels(); // Save pixel brightness for fast lookup.
}

function drawLeft(pg) { drawNYU(pg, 0); }
function drawRight(pg) { drawNYU(pg, PI); } // Same pattern, opposite phase.

// 11 — MOIRE-STYLE TYPOGRAPHY (mid controls wave and thickness)
function drawNYU(pg, offset) {
  pg.background(0);
  pg.push();
  pg.noStroke();
  let phase = stripePhase + offset;
  let wave = 1 + STRIPE_WAVE * midLevel;
  for (let x = STRIPE_GAP; x < SW - STRIPE_GAP; x += STRIPE_GAP) {
    // Second wave creates interference-like bands across the stripes.
    let envelope = 0.5 + 0.5 * sin(x*0.11 + phase);
    for (let y = 4; y < SH-4; y += 3) {
      let i = 4 * (y * SW + x); // Index of this pixel in the RGBA array.
      let letter = nyuMask.pixels[i] / 255; // White = inside NYU.
      let shift = sin(y*0.045 + x*0.085 + phase) * wave;
      let pulse = 0.5 + 0.5 * sin(y*0.075 - phase + x*0.055);
      let thick = 0.6 + letter * (1.7 + 3.0*midLevel) * (0.45 + 0.55*pulse);
      let light = 35 + letter * (120 + 70*midLevel) * (0.6 + 0.4*envelope);
      pg.fill(57, 255, 20, light); // Change RGB here for red or white stripes.
      pg.rect(x + shift - thick/2, y, thick, 3.2);
    }
  }
  pg.pop();
  drawFrame(pg, SW, SH);
}

// 12 — ARCHITECTURAL LINES (volume controls border brightness and width)
function drawFrame(pg, w, h) {
  pg.push();
  pg.noFill();
  let weight = lerp(1, 3, volumeLevel); // Border stays thin even at full volume.
  pg.strokeWeight(weight);
  pg.stroke(57, 255, 20, lerp(90, 230, volumeLevel));
  pg.rect(3, 3, w-6, h-6);
  pg.stroke(255, lerp(45, 155, volumeLevel));
  pg.strokeWeight(1);
  pg.rect(7, 7, w-14, h-14); // Second, white inner outline.
  pg.pop();
}

// 13 — CONTROLS
function createControls() {
  panel = createDiv().id('controls');
  function button(label, action) { createButton(label).parent(panel).mousePressed(action); }
  button('PLAY', async () => {
    if (!ready) return;
    try {
      await getAudioContext().resume(); // Browser requires a user click.
      if (!song.isPlaying()) song.play();
      statusText.html('Playing');
    } catch (error) { statusText.html('Playback error: ' + error.message); }
  });
  button('PAUSE', () => { if (ready) song.pause(); });
  button('STOP', () => { if (ready) song.stop(); });
  button('CALIBRATE', () => { blackout = false; pMapper.toggleCalibration(); });
  button('SAVE MAP', () => pMapper.save('map.json'));
  button('PHOTO', togglePhoto);
  button('BLACKOUT', toggleBlackout);
  button('FULLSCREEN', () => fullscreen(!fullscreen()));
  manual = createCheckbox('MANUAL TEST', false).parent(panel);
  function slider(label) {
    let row = createDiv(label + ' ').parent(panel);
    return createSlider(0, 100, 50, 1).parent(row);
  }
  bassSlider = slider('BASS');
  midSlider = slider('MID');
  highSlider = slider('HIGH');
  statusText = createDiv('Loading music…').parent(panel);
  meterText = createDiv('').parent(panel);
  createDiv('C calibrate · S save · P photo · H panel · F fullscreen · B blackout').parent(panel);
}

function toggleBlackout() {
  blackout = !blackout;
  if (blackout) pMapper.stopCalibration(); // Hide calibration lines too.
}

function keyPressed() {
  if (key.toLowerCase() === 'c') { blackout = false; pMapper.toggleCalibration(); }
  if (key.toLowerCase() === 's') pMapper.save('map.json');
  if (key.toLowerCase() === 'p') togglePhoto();
  if (key.toLowerCase() === 'h') {
    let el = panel.elt;
    el.style.display = el.style.display === 'none' ? '' : 'none';
  }
  if (key.toLowerCase() === 'f') fullscreen(!fullscreen());
  if (key.toLowerCase() === 'b') toggleBlackout();
}
