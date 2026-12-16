// FINAL — VJ + PROJECTION MAPPING / HIGH-FREQUENCY SWEEP + COLOR THEMES
// p5.js 2.x / p5.mapper / p5.sound

// 1. VARIABLES AND PARAMETERS
let pMapper, leftMap, centerMap, rightMap;
let song, fft, highFFT, amp, referencePhoto, nyuMask;
let bass = 0, mid = 0, treble = 0, volume = 0;
let tunnelTime = 0, waveTime = 0;
let moireDrift = 0; // Horizontal position of layer 1.
let fastHigh = 0;    // A faster version of the high value.
let lastHigh = 0;    // High value from the previous frame.
let highRise = 0;    // How much high energy has just increased.
let moireImpulse = 0; // Extra movement after a sound hit.
let sweepX = 0;     // Center of the moving wave.
let sweepOn = false;
let lastSweep = -10000; // Time of the last sweep in ms.
let meter;
let manual, bassSlider, midSlider, highSlider, status;
let panel, themeSelect, highGainSlider;
let themeIndex = 1; // Default: Ice Signal.
let highRaw = 0; // High energy before smoothing.
let showPhoto = false;
let musicReady = false;

const W = 1200, H = 800;
const SW = 320, SH = 220; // Side artwork size.
const CW = 440, CH = 260; // Center artwork size.
const RINGS = 24;         // Number of tunnel circles.
const SPOKES = 40;        // Number of radial lines.
const GAP = 5;            // Layer 1 spacing in pixels.
const GAP2 = 5.6;         // Layer 2 spacing; small difference creates broad bands.
// SMOOTH SWEEP PARAMETERS (speeds are per frame at 30 FPS).
const WAVE = 7;             // Normal wave bend at full high energy, in pixels.
const HIGH_MOVE_SPEED = 0.65; // Layer 1 speed at full high energy; zero = still.
const HIGH_PHASE_SPEED = 0.055; // Layer 2 phase speed at full high energy.
const HIGH_HIT_THRESHOLD = 0.025; // Minimum sudden high rise (0–1). Lower = easier to trigger.
const HIT_COOLDOWN = 500;   // Minimum time between sweeps, in milliseconds.
const HIGH_HIT_BOOST = 0.7;  // Extra stripe speed after a hit, in pixels/frame.
const IMPULSE_DECAY = 0.88; // Keep 88% of extra speed each frame; lower fades faster.
const SWEEP_SPEED = 9;      // Base speed of the traveling wave, in pixels/frame.
const SWEEP_WIDTH = 95;     // Half-width of the soft wave band, in pixels.
const SWEEP_AMPLITUDE = 16; // Extra sideways bend at the center of the sweep.
const SMOOTH = 0.12;      // Smaller = smoother audio response.
const MIN_ALPHA = 30;    // Skull opacity when mid is zero.
const HIGH_LOW = 1800;   // High band now includes upper mids / sharp percussion.
const HIGH_SPLIT1 = 4000; // First high sub-band ends here (Hz).
const HIGH_SPLIT2 = 8000; // Second high sub-band ends here (Hz).
const HIGH_MAX = 16000;   // Upper limit, capped at Nyquist in the analyzer.
const HIGH_DB_MIN = -80;  // Quiet reference. Lower = more weak sounds visible.
const HIGH_DB_MAX = -20;  // Strong reference. Raise if high stays near 1.
const HIGH_GAIN = 8;      // Default sensitivity boost in dB. Adjustable in panel.
const HIGH_SMOOTH = 0.28; // Visual high response, faster than bass and mid.
const HIGH_FFT_SMOOTH = 0.35; // Less FFT smoothing for short percussion hits.
const HIGH_FAST_SMOOTH = 0.65; // Fast response for detecting sudden high changes.

// Each theme: name, skull, stripe 1, stripe 2, tunnel, outer frame, inner frame.
// RGB arrays use 0–255. Black background stays the same in every theme.
const themes = [
  ['Terminal Green', [57,255,20], [160,50,255], [57,255,20], [255,255,255], [57,255,20], [255,255,255]],
  ['Ice Signal', [100,225,255], [85,195,255], [190,245,255], [230,245,255], [100,225,255], [230,245,255]],
  ['Crimson Error', [255,65,100], [255,55,80], [255,160,130], [255,215,210], [255,75,105], [255,215,210]],
  ['Ultraviolet', [205,145,255], [145,105,255], [255,150,220], [235,220,255], [205,145,255], [235,220,255]],
  ['Amber Machine', [255,200,75], [255,155,45], [255,230,145], [255,240,210], [255,200,75], [255,240,210]],
  ['Ghost Protocol', [245,245,245], [200,200,200], [255,255,255], [235,235,235], [245,245,245], [180,180,180]],
  ['Acid Orchid', [235,130,255], [105,220,255], [235,130,255], [225,235,255], [105,220,255], [235,130,255]]
];
const SONG_FILE = 'club.mp3';

// 1 = draw a digit; 0 = leave that cell empty.
let skull = [
  '00000111111111100000',
  '00011111111111111000',
  '00111111111111111100',
  '01111111111111111110',
  '11111111111111111111',
  '11100011111111000111',
  '11000001111110000011',
  '11000001111110000011',
  '11100011111111000111',
  '11111111100111111111',
  '01111111000011111110',
  '00111111100111111100',
  '00011111111111111000',
  '00001111111111110000',
  '00001101010110110000',
  '00001101010110110000',
  '00001111111111110000',
  '00000111111111100000'
];

// 2. SETUP
function setup() {
  pixelDensity(1);
  createCanvas(W, H, WEBGL).id('vjCanvas');
  frameRate(30);

  // Three surfaces; each has four draggable corners.
  pMapper = createProjectionMapper(this);
  leftMap = pMapper.createQuadMap(SW, SH, 12, 8);
  centerMap = pMapper.createQuadMap(CW, CH, 12, 8);
  rightMap = pMapper.createQuadMap(SW, SH, 12, 8);
  pMapper.moveAll();
  setLayout(false);

  createNYUMask();
  createControls();
  loadAssets();
}

async function loadAssets() {
  // Missing photo or music does not stop manual demo.
  try {
    referencePhoto = await loadImage('reference.webp');
  } catch (error) {
    console.log('Reference photo unavailable.');
  }
  try {
    song = await loadSound(SONG_FILE);
    fft = new p5.FFT(512);
    amp = new p5.Amplitude(0.8);
    song.connect(fft);
    song.connect(amp);
    // Separate FFT keeps the original bass analyzer unchanged.
    highFFT = new p5.FFT(512);
    if (highFFT.analyzer && typeof highFFT.analyzer.smoothing === 'number') {
      highFFT.analyzer.smoothing = HIGH_FFT_SMOOTH;
    }
    song.connect(highFFT);
    musicReady = true;
    status.html('Music ready. Press PLAY.');
  } catch (error) {
    status.html('Add song.mp3 or use MANUAL TEST.');
  }
}

// 3. MAIN LOOP
function draw() {
  background(0);
  updateAudio();

  // Bass changes tunnel speed.
  tunnelTime = (tunnelTime + 0.003 + bass * 0.010) % 1;
  // Update both side screens only once per frame.
  updateMoire();

  if (frameCount % 6 === 0) {
    meter.html('BASS: ' + bass.toFixed(2) + ' | MID: ' + mid.toFixed(2) +
      ' | HIGH: ' + treble.toFixed(2) + ' | RAW: ' + highRaw.toFixed(2) +
      ' | GAIN: ' + highGainSlider.value() + ' dB' +
      ' | RISE: ' + highRise.toFixed(3) +
      ' | SWEEP: ' + (sweepOn ? 'ON' : 'OFF'));
  }

  if (showPhoto && referencePhoto) {
    push();
    translate(0, 0, -1);
    image(referencePhoto, -W / 2, -H / 2, W, H);
    pop();
  }

  // Each function draws onto a separate projection surface.
  leftMap.displaySketch(drawLeft, 0, 0, SW, SH);
  centerMap.displaySketch(drawCenter, 0, 0, CW, CH);
  rightMap.displaySketch(drawRight, 0, 0, SW, SH);
}

// 4. AUDIO — same FFT method as the previous VJ project.
function updateAudio() {
  let b = 0, m = 0, h = 0, v = 0;
  if (manual.checked()) {
    b = bassSlider.value() / 100;
    m = midSlider.value() / 100;
    h = highSlider.value() / 100;
    v = (b + m + h) / 3;
  } else if (musicReady && song.isPlaying()) {
    let spectrum = fft.analyze();
    b = getBandEnergy(spectrum, 35, 180);
    m = getBandEnergy(spectrum, 180, HIGH_LOW);
    h = getHighEnergy(highFFT.analyze());
    v = constrain(amp.getLevel() / 0.18, 0, 1);
  }
  bass = lerp(bass, b, SMOOTH);
  mid = lerp(mid, m, SMOOTH);
  // Faster response for detecting sudden sound changes.
  highRaw = h;
  fastHigh = lerp(fastHigh, h, HIGH_FAST_SMOOTH);
  treble = lerp(treble, h, HIGH_SMOOTH);
  volume = lerp(volume, v, SMOOTH);
}

function getBandEnergy(spectrum, lowHz, highHz) {
  let nyquist = getAudioContext().sampleRate / 2;
  let lo = floor(lowHz / nyquist * spectrum.length);
  let hi = min(spectrum.length - 1, ceil(highHz / nyquist * spectrum.length));
  lo = constrain(lo, 0, hi);
  let sum = 0;
  for (let i = lo; i <= hi; i++) {
    sum += spectrum[i];
  }
  let avg = sum / (hi - lo + 1);
  let db = 20 * Math.log10(avg + 0.000001);
  return constrain(map(db, -100, -10, 0, 1), 0, 1);
}

// Analyze smaller high bands separately so short bright sounds are not diluted.
function getHighEnergy(spectrum) {
  let a = getHighBandDB(spectrum, HIGH_LOW, HIGH_SPLIT1);
  let b = getHighBandDB(spectrum, HIGH_SPLIT1, HIGH_SPLIT2);
  let c = getHighBandDB(spectrum, HIGH_SPLIT2, HIGH_MAX);
  // Use the strongest band. Gain adds sensitivity before mapping to 0–1.
  let db = max(a, b, c) + Number(highGainSlider.value());
  return constrain(map(db, HIGH_DB_MIN, HIGH_DB_MAX, 0, 1), 0, 1);
}

function getHighBandDB(spectrum, lowHz, highHz) {
  let nyquist = getAudioContext().sampleRate / 2;
  // Skip frequencies that cannot exist at this sample rate.
  if (lowHz >= nyquist || highHz <= lowHz) return -120;
  let lo = constrain(ceil(lowHz / nyquist * spectrum.length), 0, spectrum.length - 1);
  let hi = constrain(floor(highHz / nyquist * spectrum.length), lo, spectrum.length - 1);
  let sum = 0;
  for (let i = lo; i <= hi; i++) {
    // Square each value so strong frequency bins count more.
    sum += spectrum[i] * spectrum[i];
  }
  // RMS = square root of the average of squared amplitudes.
  let rms = sqrt(sum / (hi - lo + 1));
  return 20 * Math.log10(rms + 0.000001);
}

// 5. MOIRE MOTION — one shared state for both screens.
function updateMoire() {
  // Compare this frame with the previous frame.
  highRise = max(0, fastHigh - lastHigh);
  lastHigh = fastHigh;

  // Do not restart a wave while it is crossing the screen.
  if (!sweepOn && highRise > HIGH_HIT_THRESHOLD &&
      millis() - lastSweep > HIT_COOLDOWN) {
    startSweep();
  }

  // Squaring high keeps quiet sounds from moving too much.
  let speed = treble * treble;

  // Stronger high = faster movement in both layers.
  moireDrift = (moireDrift + speed * HIGH_MOVE_SPEED + moireImpulse) % GAP;
  waveTime = (waveTime + speed * HIGH_PHASE_SPEED) % TWO_PI;

  // Extra speed fades instead of stopping suddenly.
  moireImpulse *= IMPULSE_DECAY;

  if (sweepOn) {
    // Stronger high also makes the sweep travel faster.
    sweepX += SWEEP_SPEED + treble * 5;

    // Stop after the whole soft band leaves the screen.
    if (sweepX > SW + SWEEP_WIDTH) {
      sweepOn = false;
    }
  }
}

function startSweep() {
  sweepOn = true;
  sweepX = -SWEEP_WIDTH; // Start outside the left edge.
  moireImpulse = HIGH_HIT_BOOST;
  lastSweep = millis();
}

// 6. CENTER SCREEN
function drawCenter(pg) {
  pg.background(0);
  drawTunnel(pg); // Background layer.
  drawSkull(pg);  // Foreground layer.
  drawFrame(pg, CW, CH);
}

function drawTunnel(pg) {
  pg.push();
  pg.translate(CW / 2, CH / 2);
  pg.noFill();
  pg.strokeWeight(0.8);
  let outer = sqrt(CW * CW + CH * CH) / 2;

  // Straight lines from center to outside.
  themeStroke(pg, 4, 65);
  for (let i = 0; i < SPOKES; i++) {
    let angle = TWO_PI * i / SPOKES;
    pg.line(cos(angle)*8, sin(angle)*8, cos(angle)*outer, sin(angle)*outer);
  }
  // Circles get bigger as they move toward the viewer.
  for (let i = 0; i < RINGS; i++) {
    let z = (i / RINGS + tunnelTime) % 1;
    let radius = 8 * pow(outer / 8, z); // Perspective spacing.
    themeStroke(pg, 4, 25 + 105 * sin(PI * z));
    pg.circle(0, 0, radius * 2);
  }
  pg.pop();
}

function drawSkull(pg) {
  pg.push();
  pg.textAlign(CENTER, CENTER);
  pg.textFont('monospace');
  let step = 10; // Distance between digits.
  pg.textSize(step);
  pg.noStroke();
  // Mid now controls skull opacity.
  themeFill(pg, 1, map(mid, 0, 1, MIN_ALPHA, 255));

  // The array decides where each digit appears.
  for (let row = 0; row < skull.length; row++) {
    for (let col = 0; col < skull[row].length; col++) {
      if (skull[row][col] === '1') {
        let digit = floor(noise(col * 0.7, row * 0.8, floor(millis() / 650) * 0.6) * 100) % 2;
        let x = CW / 2 + (col - (skull[row].length - 1) / 2) * step;
        let y = CH / 2 + (row - (skull.length - 1) / 2) * step;
        pg.text(digit, x, y);
      }
    }
  }
  pg.pop();
}

// 7. SIDE SCREENS — NYU stripe mask
function createNYUMask() {
  nyuMask = createGraphics(SW, SH);
  nyuMask.pixelDensity(1);
  nyuMask.background(0);
  nyuMask.fill(255);
  nyuMask.textFont('sans-serif');
  nyuMask.textStyle(BOLD);
  nyuMask.textSize(145);
  nyuMask.textAlign(CENTER, CENTER);
  let scaleX = min(1, (SW - 20) / nyuMask.textWidth('NYU'));
  nyuMask.translate(SW / 2, SH / 2);
  nyuMask.scale(scaleX, 1);
  nyuMask.text('NYU', 0, 0);
  nyuMask.loadPixels(); // Read the black/white letter pixels once.
}

function drawLeft(pg) {
  drawNYU(pg, 0);
}
function drawRight(pg) {
  drawNYU(pg, PI); // Opposite wave phase.
}
function drawNYU(pg, offset) {
  pg.background(0);
  pg.noStroke();

  // Layer 1: straight stripes move faster with stronger high.
  for (let x = -GAP; x < SW + GAP; x += GAP) {
    let movingX = x + moireDrift;
    let sampleX = constrain(floor(movingX), 0, SW - 1);
    for (let y = 0; y < SH; y += 4) {
      let i = 4 * (y * SW + sampleX); // RGBA pixel index.
      let letter = nyuMask.pixels[i] / 255; // 0 outside, 1 inside.
      let thick = 0.8 + letter * 2.05;
      let light = 50 + letter * 100;
      themeFill(pg, 2, light);
      pg.rect(movingX - thick / 2, y, thick, 4.05);
    }
  }

  // Layer 2: curved stripes with a slightly different spacing.
  // Extend the loop so bent lines can enter from outside the screen.
  let margin = GAP2 + WAVE + SWEEP_AMPLITUDE + 3;
  for (let x = -margin; x < SW + margin; x += GAP2) {

    // Distance from this line to the moving sweep center.
    let d = abs(x - sweepX);
    let band = 0;
    if (sweepOn && d < SWEEP_WIDTH) {
      // Cosine makes both edges of the band fade smoothly to zero.
      // band = 1 at the center, 0 at the edges.
      band = (1 + cos(PI * d / SWEEP_WIDTH)) / 2;
    }

    for (let y = 0; y < SH; y += 4) {
      // 0.045: vertical wave density; 0.025: phase between lines.
      let wave = sin(y * 0.045 + x * 0.025 + waveTime + offset);
      let baseWave = wave * (1 + treble * WAVE);

      // The moving band bends the stripes, without a bright flash.
      let sweepWave = sin(y * 0.055 - d * 0.025 + offset);
      let sweepBoost = sweepWave * band * SWEEP_AMPLITUDE;
      let movingX = x + baseWave + sweepBoost;

      // Read the letter mask at the actual line position.
      let sampleX = constrain(floor(movingX), 0, SW - 1);
      let i = 4 * (y * SW + sampleX);
      let letter = nyuMask.pixels[i] / 255;

      // Keep the original NYU contrast and thin line style.
      let thick = 0.55 + letter * (0.9 + treble * 0.9);
      let light = 25 + letter * 90;
      themeFill(pg, 3, light);
      pg.rect(movingX - thick / 2, y, thick, 4.05);
    }
  }

  // Draw the border in the selected color theme.
  drawFrame(pg, SW, SH);
}

// 8. ARCHITECTURAL LINES — overall volume controls the frame.
function drawFrame(pg, w, h) {
  pg.noFill();
  themeStroke(pg, 5, map(volume, 0, 1, 90, 230));
  pg.strokeWeight(map(volume, 0, 1, 1, 3));
  pg.rect(3, 3, w - 6, h - 6);
  themeStroke(pg, 6, 120);
  pg.strokeWeight(1);
  pg.rect(7, 7, w - 14, h - 14);
}

// Color helpers: choose RGB from the active theme, keep existing alpha.
function themeFill(pg, index, alpha) {
  let c = themes[themeIndex][index];
  pg.fill(c[0], c[1], c[2], alpha);
}
function themeStroke(pg, index, alpha) {
  let c = themes[themeIndex][index];
  pg.stroke(c[0], c[1], c[2], alpha);
}

// 9. CONTROLS
function createControls() {
  panel = createDiv().id('controls');
  createButton('PLAY').parent(panel).mousePressed(playMusic);
  createButton('PAUSE').parent(panel).mousePressed(pauseMusic);
  createButton('STOP').parent(panel).mousePressed(stopMusic);
  createButton('CALIBRATE').parent(panel).mousePressed(calibrate);
  createButton('PHOTO').parent(panel).mousePressed(togglePhoto);
  createButton('SAVE MAP').parent(panel).mousePressed(saveMap);
  createButton('TEST SWEEP').parent(panel).mousePressed(() => {
    if (!sweepOn) startSweep();
  });
  manual = createCheckbox('MANUAL TEST', true).parent(panel);
  bassSlider = createSlider(0, 100, 45).parent(createDiv('BASS ').parent(panel));
  midSlider = createSlider(0, 100, 50).parent(createDiv('MID ').parent(panel));
  highSlider = createSlider(0, 100, 75).parent(createDiv('HIGH ').parent(panel));
  // Higher gain helps weak high frequencies. Lower it if HIGH stays at 1.
  highGainSlider = createSlider(-12, 24, HIGH_GAIN, 1)
    .parent(createDiv('HIGH GAIN (dB) ').parent(panel));
  themeSelect = createSelect().parent(createDiv('COLOR THEME ').parent(panel));
  for (let i = 0; i < themes.length; i++) {
    themeSelect.option(themes[i][0], String(i));
  }
  themeSelect.selected(String(themeIndex));
  themeSelect.changed(() => {
    themeIndex = Number(themeSelect.value());
  });
  status = createDiv('Loading music...').parent(panel);
  meter = createDiv('BASS: 0 | MID: 0 | HIGH: 0 | RAW: 0 | RISE: 0 | SWEEP: OFF').parent(panel);
  createDiv('C: calibrate / P: photo / H: hide controls / S: save').parent(panel);
}
async function playMusic() {
  if (musicReady) {
    await getAudioContext().resume();
    manual.checked(false);
    if (!song.isPlaying()) song.play();
  }
}
function pauseMusic() { if (musicReady) song.pause(); }
function stopMusic() { if (musicReady) song.stop(); }
function calibrate() { pMapper.toggleCalibration(); }
function saveMap() { pMapper.save('map.json'); }
function togglePhoto() {
  showPhoto = !showPhoto;
  setLayout(showPhoto);
}
function keyPressed() {
  if (key === 'c' || key === 'C') calibrate();
  if (key === 'p' || key === 'P') togglePhoto();
  if (key === 's' || key === 'S') saveMap();
  if (key === 'h' || key === 'H') {
    if (panel.elt.style.display === 'none') panel.show();
    else panel.hide();
  }
}

// 10. MAPPING PRESETS — library-specific code, not animation logic.
// The coordinates below match the reference photo approximately.
function setLayout(photo) {
  if (photo) {
    setQuad(leftMap, [[246,385],[373,385],[373,472],[246,473]]);
    setQuad(centerMap, [[515,376],[683,376],[683,461],[515,461]]);
    setQuad(rightMap, [[825,381],[958,381],[958,470],[825,470]]);
  } else {
    setQuad(leftMap, [[28,290],[348,290],[348,510],[28,510]]);
    setQuad(centerMap, [[380,270],[820,270],[820,530],[380,530]]);
    setQuad(rightMap, [[852,290],[1172,290],[1172,510],[852,510]]);
  }
}
function setQuad(quad, corners) {
  // Convert canvas coordinates into the mapper's WEBGL coordinates.
  let data = quad.toJSON();
  let ids = [quad.TL, quad.TR, quad.BR, quad.BL];
  data.x = corners[0][0] - W / 2;
  data.y = corners[0][1] - H / 2;
  for (let point of data.points) {
    let i = ids.indexOf(point.i);
    if (i >= 0) {
      point.x = corners[i][0] - corners[0][0];
      point.y = corners[i][1] - corners[0][1];
    }
  }
  quad.load(data);
}
