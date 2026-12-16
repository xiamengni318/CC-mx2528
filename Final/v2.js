let pMapper, leftMap, centerMap, rightMap;
let song, fft, highFFT, amp, referencePhoto, nyuMask;
let bass = 0, mid = 0, volume = 0;
let rawVolume = 0, soundMotion = 0;
let previousShape = []; // Last normalized spectrum.
let cells = [];
let fastBass = 0, lastBass = 0, lastPop = -10000;
let fastHigh = 0, lastHigh = 0;
let bassRise = 0, highRise = 0; // Actual changes used by the triggers.
let sweepX = 0, sweepOn = false, lastSweep = -10000;
let sweepFade = 0, moireTime = 0;
let highArmed = false; // Ignore the first audio frame.
let colorScanTime = -1, lastColorScan = -10000;
let vjEye;
let leftCrawlers = [], centerCrawlers = [], rightCrawlers = [];
let eyeBPM = 110, lastTempoBeat = -1, beatIntervals = [];
let panel, status;
let showPhoto = false, musicReady = false;

const W = 1200, H = 800;
const SW = 320, SH = 220; // Side artwork size.
const CW = 440, CH = 260; // Center artwork size.
const GAP = 10;            // Layer 1 spacing in pixels.
const GAP2 = 5;         // Layer 2 spacing; small difference creates broad bands.

//MOIRE: compare the current high energy with the last frame
const HIGH_HIT_THRESHOLD = 0.22; // Minimum sudden increase (0–1).
const SWEEP_SPEED = 10; // Pixels per frame at 30 FPS (300 px/sec).
const SWEEP_WIDTH = 125; // Half-width of the moving wave.
const SWEEP_AMPLITUDE = 36; // How far the lines bend.
const IDLE_MOTION = 8.5; // Back layer: rightward speed and base bend.
const MOTION_BEND = 16; // Extra bend when the sound changes (pixels).
const VOLUME_REFERENCE = 0.9; // Loudness reference, tune using RAW VOL.
const MOTION_LOW = 0.13, MOTION_HIGH = 0.37; // Spectral change range.
const BASE_WAVE = 5.5; // Small, static bend in the front layer.
const SMOOTH = 0.22; // Bass, mid and volume smoothing.
const MIN_ALPHA = 115; // Eye opacity when mid is zero.
const MID_HIGH = 1800;
const HIGH_LOW = 1800; // Start of the high band (Hz).
const HIGH_MAX = 8000; // End of the high band (Hz).
const HIGH_FFT_SMOOTH = 0.35; // 0 = no FFT smoothing.

//MATRIX: layout and perspective
const MATRIX_COLS = 7; // More columns = smaller groups across the screen.
const MATRIX_ROWS = 4; // More rows = smaller groups down the screen.
const MATRIX_MARGIN = 4; // Empty space around the grid, in pixels.
const MATRIX_FILL = 0.96; // Group size relative to each grid cell (0–1).
const SQUARE_LAYERS = 9; // Number of nested squares in every group.
const MIN_SCALE = 0.07; // Smallest square relative to the largest one.
const DEPTH_SHIFT = 8; // Maximum offset of the far end, in pixels.
const MATRIX_SPEED = 0.12; // Inward depth cycles per second in silence.
const MATRIX_BASS_SPEED = 0.28; // Extra depth speed at full bass.
const MATRIX_LINE_WEIGHT = 2; // Outline thickness.
const MATRIX_ALPHA = 220; // Maximum normal line opacity (0–255).

//BASS POP: sound trigger and animation
const BASS_HIT_THRESHOLD = 0.038; // Minimum rise between frames (0–1).
const BASS_MIN_LEVEL = 0.40; // Ignore very quiet bass changes.
const BASS_COOLDOWN = 40; // Minimum time between new pops, in ms.
const BASS_FAST_SMOOTH = 1; // Larger = faster response to a drum hit.
const POP_SCALE = 5.65; // Maximum size multiplier for a strong hit.
const POP_ATTACK = 0.1; // Seconds to expand.
const POP_RELEASE = 0.80; // Seconds to shrink back.
const POP_DELAY = 0.020; // Seconds between the nested squares' pops.

// COLOR PALETTE
const YELLOW = [255, 240, 0]; // Bright yellow: eye and front stripes.
const BLUE = [150, 50, 255];    // Your purple-blue: matrix and back stripes.
const SONG_FILE = 'club.mp3';

// ASCII EYE
const EYE_STEP = 10;           // Distance between ASCII characters.
const EYE_HALF_WIDTH = 130;   // Half of the eye width in pixels.
const EYE_HALF_HEIGHT = 50;   // Height of the open eyelid above center.
const IRIS_RADIUS = 44;       // Iris radius in pixels.
const PUPIL_RADIUS = 8;       // Smallest dark pupil radius.
const PUPIL_GROWTH = 26;      // Extra pupil radius when the sound changes.
const GAZE_DISTANCE = 42;     // Maximum left/right pupil travel.
const GAZE_BEATS = 8;         // Beats in one complete left-right cycle.
const BLINK_MIN = 3;          // Minimum time between blinks (seconds).
const BLINK_MAX = 8;          // Maximum time between blinks (seconds).
const BLINK_CLOSE = 0.2;     // Seconds to close the eyelids.
const BLINK_HOLD = 0.06;      // Seconds to stay closed.
const BLINK_OPEN = 0.4;      // Seconds to open the eyelids.
const DEFAULT_BPM = 110;      // Fallback tempo.

//BORDER CRAWLERS
const CRAWLER_COUNT = 20;      // Independent segments on each screen.
const CRAWLER_INSET = 1;      // Distance from the edge in pixels.
const CRAWLER_MIN_LEN = 10;   // Shortest segment in pixels.
const CRAWLER_MAX_LEN = 105;   // Longest segment in pixels.
const CRAWLER_MIN_SPEED = 10; // Slowest speed in pixels/second.
const CRAWLER_MAX_SPEED = 250; // Fastest speed in pixels/second.

// COLOR SCAN: a gentle local color band on the matrix
const SCAN_RISE = 0.10; // Bass rise needed to start the scan.
const SCAN_DURATION = 2.5; // Seconds to cross the matrix.
const SCAN_COOLDOWN = 6000; // Minimum time between scans (ms).
const SCAN_WIDTH = 65; // Half-width of the color band (px).
const SCAN_MIX = 0.95; // Maximum yellow mixed into purple-blue.

//CONSOLE DEBUG 
const LOG_AUDIO = true; // false = silent console during a show.
const LOG_INTERVAL = 700; // Milliseconds between audio logs.
let latestSpectrum = [], lastAudioLog = -10000;

// MATRIX CELL CLASS
// One object = one group of squares at one grid position.
class MatrixCell {
  // Set the square group's position, size, starting depth, and pop state.
  constructor(x, y, size) {
    this.x = x; // Center of the group.
    this.y = y;
    this.size = size; // Normal size of the largest square.
    this.depth = random(1); // Different starting depth for each group.
    this.popTime = -1; // -1 means no pop is running.
    this.popStrength = 0;
    this.vanishX = constrain((CW / 2 - x) * 0.08, -DEPTH_SHIFT, DEPTH_SHIFT);
    this.vanishY = constrain((CH / 2 - y) * 0.08, -DEPTH_SHIFT, DEPTH_SHIFT);
  }
  // Start the pop timer and limit the hit strength to 0-1.
  triggerPop(strength) {
    this.popTime = 0;
    this.popStrength = constrain(strength, 0, 1);
  }
  // Move the squares inward using bass and advance the pop timer using elapsed time.
  update(dt) {
    // Move from near to far: squares shrink instead of growing.
    this.depth = (this.depth - (MATRIX_SPEED + bass * MATRIX_BASS_SPEED) * dt + 1) % 1;
    if (this.popTime >= 0) {
      this.popTime += dt;
      let end = POP_ATTACK + POP_RELEASE + (SQUARE_LAYERS - 1) * POP_DELAY;
      if (this.popTime >= end) this.popTime = -1;
    }
  }
  // Use time and layer delay to make each square grow quickly, then shrink back.
  getPop(layer) {
    if (this.popTime < 0) return 0;
    let t = this.popTime - layer * POP_DELAY;
    if (t < 0) return 0;
    if (t < POP_ATTACK) {
      return sin(t / POP_ATTACK * HALF_PI) * this.popStrength;
    }
    let recovery = constrain((t - POP_ATTACK) / POP_RELEASE, 0, 1);
    return pow(1 - recovery, 2) * this.popStrength;
  }
  // Draw nested squares with depth, pop size, fading, and scan color.
  display(pg) {
    pg.push();
    pg.translate(this.x, this.y);
    pg.rectMode(CENTER);
    pg.noFill();
    pg.strokeWeight(MATRIX_LINE_WEIGHT);
    let mix = vjScanAmount(this.x);
    let rgb = [lerp(BLUE[0], YELLOW[0], mix),
      lerp(BLUE[1], YELLOW[1], mix),
      lerp(BLUE[2], YELLOW[2], mix)];
    vjStroke(pg, rgb, 45);
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sy = -1; sy <= 1; sy += 2) {
        pg.line(sx * this.size / 2, sy * this.size / 2,
          this.vanishX + sx * this.size * MIN_SCALE / 2,
          this.vanishY + sy * this.size * MIN_SCALE / 2);
      }
    }
    for (let i = 0; i < SQUARE_LAYERS; i++) {
      let z = (i / SQUARE_LAYERS + this.depth) % 1;
      let scale = MIN_SCALE * pow(1 / MIN_SCALE, z);
      let pop = this.getPop(i);
      let s = this.size * scale * (1 + pop * (POP_SCALE - 1));
      let x = this.vanishX * (1 - z);
      let y = this.vanishY * (1 - z);
      let fadeIn = constrain(z / 0.12, 0, 1);
      let fadeOut = constrain((1 - z) / 0.12, 0, 1);
      let alpha = map(z, 0, 1, 28, MATRIX_ALPHA) * min(fadeIn, fadeOut);
      vjStroke(pg, rgb, alpha);
      pg.rect(x, y, s, s);
    }
    pg.pop();
  }
}

// Use two loops to place square groups in a grid and store them in an array.
function createSquareMatrix() {
  cells = [];
  let cellW = (CW - MATRIX_MARGIN * 2) / MATRIX_COLS;
  let cellH = (CH - MATRIX_MARGIN * 2) / MATRIX_ROWS;
  let size = min(cellW, cellH) * MATRIX_FILL;
  for (let row = 0; row < MATRIX_ROWS; row++) {
    for (let col = 0; col < MATRIX_COLS; col++) {
      let x = MATRIX_MARGIN + cellW * (col + 0.5);
      let y = MATRIX_MARGIN + cellH * (row + 0.5);
      cells.push(new MatrixCell(x, y, size));
    }
  }
}

// Choose a random square group that is not already popping, then start its pop.
function popRandomCell(strength) {
  let available = [];
  for (let cell of cells) {
    if (cell.popTime < 0) available.push(cell);
  }
  if (available.length > 0) {
    let chosen = random(available);
    chosen.triggerPop(strength);
  }
}

// Compare bass with the previous frame to trigger pops, beats, and color scans. Update all groups.
function updateMatrix() {
  let dt = constrain(deltaTime / 1000, 0, 0.05);
  bassRise = max(0, fastBass - lastBass);
  lastBass = fastBass;
  if (bassRise > BASS_HIT_THRESHOLD && fastBass > BASS_MIN_LEVEL &&
      millis() - lastPop >= BASS_COOLDOWN) {
    let strength = map(bassRise, BASS_HIT_THRESHOLD, 0.20, 0.5, 1, true);
    popRandomCell(strength);
    lastPop = millis();
    if (vjMusicActive()) {
      vjRecordBeat(lastPop);
      if (bassRise > SCAN_RISE) vjStartScan();
    }
  }
  for (let cell of cells) cell.update(dt);
}

// Loop through the cells and draw each square group.
function drawMatrix(pg) {
  for (let cell of cells) cell.display(pg);
}

// ASCII EYE CLASS
// One object stores the eyelids, iris, gaze and blink timer.
class AsciiEye {
  // Set the starting gaze, open eyelids, and a random wait before the first blink.
  constructor() {
    this.open = 1;
    this.look = 0;
    this.phase = 0;
    this.blinkTime = -1;
    this.wait = random(BLINK_MIN, BLINK_MAX);
  }
  // Start a blink only if the eye is not already blinking.
  startBlink() {
    if (this.blinkTime < 0) this.blinkTime = 0;
  }
  // Use BPM and a sine wave to move the gaze. Use timers to close and reopen the eyelids.
  update(dt, bpm) {
    this.phase = (this.phase + TWO_PI * bpm / 60 / GAZE_BEATS * dt) % TWO_PI;
    this.look = sin(this.phase) * GAZE_DISTANCE;
    if (this.blinkTime < 0) {
      this.wait -= dt;
      if (this.wait <= 0) this.startBlink();
    }
    if (this.blinkTime >= 0) {
      this.blinkTime += dt;
      let t = this.blinkTime;
      if (t < BLINK_CLOSE) {
        this.open = (1 + cos(PI * t / BLINK_CLOSE)) / 2;
      } else if (t < BLINK_CLOSE + BLINK_HOLD) {
        this.open = 0;
      } else if (t < BLINK_CLOSE + BLINK_HOLD + BLINK_OPEN) {
        let p = (t - BLINK_CLOSE - BLINK_HOLD) / BLINK_OPEN;
        this.open = (1 - cos(PI * p)) / 2;
      } else {
        this.open = 1;
        this.blinkTime = -1;
        this.wait = random(BLINK_MIN, BLINK_MAX);
      }
    }
  }
  // Draw characters inside the eyelids. Mid controls opacity; soundMotion controls pupil size.
  display(pg) {
    pg.push();
    pg.translate(CW / 2, CH / 2);
    pg.textFont('monospace');
    pg.textAlign(CENTER, CENTER);
    pg.textSize(EYE_STEP + 0.7);
    pg.noStroke();
    let alpha = map(mid, 0, 1, MIN_ALPHA, 255);
    // Only the dark pupil grows when the spectrum changes.
    let pupilRadius = PUPIL_RADIUS + soundMotion * PUPIL_GROWTH;
    for (let x = -EYE_HALF_WIDTH; x <= EYE_HALF_WIDTH; x += EYE_STEP) {
      let u = x / EYE_HALF_WIDTH;
      let lid = EYE_HALF_HEIGHT * pow(max(0, 1 - u * u), 1.05) * this.open;
      for (let row = -ceil(EYE_HALF_HEIGHT / EYE_STEP); row <= ceil(EYE_HALF_HEIGHT / EYE_STEP); row++) {
        let y = row * EYE_STEP;
        if (abs(y) > lid + EYE_STEP / 2) continue;
        let r = sqrt(pow(x - this.look, 2) + y * y);
        let ch = '';
        let opacity = alpha;
        if (abs(abs(y) - lid) <= EYE_STEP / 2) {
          ch = y < 0 ? '#' : '+';
        } else if (r < pupilRadius) {
          if (dist(x, y, this.look - 8, -8) < 6) ch = '*';
        } else if (r < IRIS_RADIUS) {
          let a = atan2(y, x - this.look);
          ch = r > IRIS_RADIUS - EYE_STEP ? '@' :
            (sin(a * 17 + r * 0.3) > 0 ? '1' : '0');
        } else {
          ch = noise(x * 0.08 + 20, y * 0.08 + 20) > 0.56 ? ':' : '.';
          opacity = alpha * 0.55;
        }
        if (ch !== '') {
          vjFill(pg, YELLOW, opacity);
          pg.text(ch, x, y);
        }
      }
    }
    pg.pop();
  }
}

// TEMPO ESTIMATE
// Save recent beat intervals and use the middle value (median).
// Save the time between recent bass hits, ignoring hits that are too close together.
function vjRecordBeat(now) {
  if (lastTempoBeat >= 0) {
    let interval = now - lastTempoBeat;
    if (interval < 330) return; // Ignore extra hits inside one beat.
    if (interval <= 1500) {
      beatIntervals.push(interval);
      if (beatIntervals.length > 8) beatIntervals.shift();
    } else if (interval > 1500) {
      beatIntervals = [];
    }
  }
  lastTempoBeat = now;
}

// Use the middle beat interval to estimate BPM, then slowly move toward that BPM.
function vjUpdateTempo() {
  // Use a fallback until enough valid beats have been detected.
  let target = DEFAULT_BPM;
  if (vjMusicActive() && beatIntervals.length >= 3 &&
      millis() - lastTempoBeat < 2500) {
    // Sort a copy from shortest to longest interval to find the middle value.
    let sorted = beatIntervals.slice().sort((a, b) => a - b);
    let n = sorted.length;
    let interval = sorted[floor(n / 2)];
    if (n % 2 === 0) interval = (interval + sorted[n / 2 - 1]) / 2;
    target = constrain(60000 / interval, 50, 180);
  }
  eyeBPM = lerp(eyeBPM, target, 0.05);
}

// BORDER CRAWLER CLASS
// The rectangle is treated as one continuous clockwise path.
class BorderCrawler {
  // Give each border segment a starting position, random length and speed, and a color.
  constructor(w, h, index) {
    this.w = w - CRAWLER_INSET * 2;
    this.h = h - CRAWLER_INSET * 2;
    this.perimeter = 2 * (this.w + this.h);
    this.position = index * this.perimeter / CRAWLER_COUNT + random(20);
    this.length = random(CRAWLER_MIN_LEN, CRAWLER_MAX_LEN);
    this.speed = random(CRAWLER_MIN_SPEED, CRAWLER_MAX_SPEED);
    this.rgb = index % 3 === 0 ? BLUE : YELLOW;
  }
  // Move the segment along the border using speed and elapsed time. Wrap around at the end.
  update(dt) {
    this.position = (this.position + this.speed * dt) % this.perimeter;
  }
  // Turn a distance along the rectangular border into an x and y position.
  pointAt(distance) {
    let p = (distance + this.perimeter) % this.perimeter;
    let x = CRAWLER_INSET, y = CRAWLER_INSET;
    if (p < this.w) x += p;
    else if (p < this.w + this.h) {
      x += this.w; y += p - this.w;
    } else if (p < 2 * this.w + this.h) {
      x += 2 * this.w + this.h - p; y += this.h;
    } else {
      y += this.perimeter - p;
    }
    return [x, y];
  }
  // Connect points along the border to draw a moving line. Volume controls its thickness.
  display(pg) {
    pg.push();
    pg.noFill();
    pg.strokeWeight(map(volume, 0, 1, 1.2, 2.1));
    vjStroke(pg, this.rgb, 185);
    pg.beginShape();
    for (let d = 0; d < this.length; d += 2) {
      let point = this.pointAt(this.position - d);
      pg.vertex(point[0], point[1]);
    }
    let tail = this.pointAt(this.position - this.length);
    pg.vertex(tail[0], tail[1]);
    pg.endShape();
    pg.pop();
  }
}

// Create an array of moving border segments for one screen.
function buildVJCrawlers(w, h) {
  let result = [];
  for (let i = 0; i < CRAWLER_COUNT; i++) {
    result.push(new BorderCrawler(w, h, i));
  }
  return result;
}

// Loop through the border segments and draw each one.
function drawVJCrawlers(pg, list) {
  for (let crawler of list) crawler.display(pg);
}

// COLOR SCAN — move a soft color band from left to right.
// Start a color scan if none is running and enough time has passed since the last one.
function vjStartScan() {
  if (colorScanTime >= 0 || millis() - lastColorScan < SCAN_COOLDOWN) return;
  colorScanTime = 0;
  lastColorScan = millis();
  if (LOG_AUDIO) console.log('[VJ] SCAN');
}

// Track the scan time in seconds and stop it when its duration ends.
function vjUpdateScan() {
  if (colorScanTime < 0) return;
  colorScanTime = (millis() - lastColorScan) / 1000;
  if (colorScanTime >= SCAN_DURATION) colorScanTime = -1;
}

// Move the scan center across the screen. Cells closer to it get more yellow.
function vjScanAmount(x) {
  if (colorScanTime < 0) return 0;
  let center = map(colorScanTime, 0, SCAN_DURATION, -SCAN_WIDTH, CW + SCAN_WIDTH);
  let d = abs(x - center);
  if (d >= SCAN_WIDTH) return 0;
  return (1 + cos(PI * d / SCAN_WIDTH)) / 2 * SCAN_MIX;
}

// CONSOLE DEBUG — frequency peaks are not musical notes.
// Find the strongest FFT bin in a frequency range and convert its index to Hz.
function vjPeakHz(spectrum, lowHz, highHz) {
  if (!spectrum.length) return null;
  let binHz = getAudioContext().sampleRate / (2 * spectrum.length);
  let lo = Math.max(1, Math.ceil(lowHz / binHz));
  let hi = Math.min(spectrum.length - 1, Math.floor(highHz / binHz));
  let best = -1, peak = 0;
  for (let i = lo; i <= hi; i++) {
    if (spectrum[i] > peak) {
      peak = spectrum[i];
      best = i;
    }
  }
  return best < 0 || peak < 0.000001 ? null : Math.round(best * binHz);
}

// Print audio values and trigger thresholds to the Console at fixed time intervals.
function logAudio() {
  if (!LOG_AUDIO || !vjMusicActive() || millis() - lastAudioLog < LOG_INTERVAL) return;
  lastAudioLog = millis();
  let peak = vjPeakHz(latestSpectrum, 35, 18000);
  let high = vjPeakHz(latestSpectrum, HIGH_LOW, HIGH_MAX);
  console.log('[VJ] PEAK: ' + (peak === null ? '--' : peak + ' Hz') +
    ' | HIGH PEAK: ' + (high === null ? '--' : high + ' Hz') +
    ' | LOW: ' + bass.toFixed(2) + ' MID: ' + mid.toFixed(2) +
    ' HIGH: ' + fastHigh.toFixed(2) +
    ' | RAW VOL: ' + rawVolume.toFixed(3) + ' VOL: ' + volume.toFixed(2) +
    ' | MOTION: ' + soundMotion.toFixed(2) +
    ' | LOW RISE: ' + bassRise.toFixed(3) + '/' + BASS_HIT_THRESHOLD +
    ' | HIGH RISE: ' + highRise.toFixed(3) + '/' + HIGH_HIT_THRESHOLD);
}

// SETUP
// Run once: create the canvas, three projection surfaces, visual objects, and controls.
function setup() {
  pixelDensity(1);
  createCanvas(W, H, WEBGL).id('vjCanvas');
  frameRate(30);
  pMapper = createProjectionMapper(this);
  leftMap = pMapper.createQuadMap(SW, SH, 12, 8);
  centerMap = pMapper.createQuadMap(CW, CH, 12, 8);
  rightMap = pMapper.createQuadMap(SW, SH, 12, 8);
  pMapper.moveAll();
  setLayout(false);
  createSquareMatrix();
  vjEye = new AsciiEye();
  leftCrawlers = buildVJCrawlers(SW, SH);
  centerCrawlers = buildVJCrawlers(CW, CH);
  rightCrawlers = buildVJCrawlers(SW, SH);
  createNYUMask();
  createControls();
  loadAssets();
  if (LOG_AUDIO) console.log('[VJ] Ready. Press PLAY to see live audio values.');
}

// Load the photo and song, then connect the song to the FFT and volume analyzers.
async function loadAssets() {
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
    highFFT = new p5.FFT(512);
    if (highFFT.analyzer && typeof highFFT.analyzer.smoothing === 'number') {
      highFFT.analyzer.smoothing = HIGH_FFT_SMOOTH;
      if (LOG_AUDIO) console.log('[VJ] FFT smoothing: ' + highFFT.analyzer.smoothing);
    } else if (LOG_AUDIO) {
      console.warn('[VJ] FFT smoothing property unavailable in this library.');
    }
    song.connect(highFFT);
    musicReady = true;
    status.html('Music ready. Press PLAY.');
    if (LOG_AUDIO) console.log('[VJ] Loaded ' + SONG_FILE);
  } catch (error) {
    status.html('Add ' + SONG_FILE + ' or use the TEST buttons.');
    console.warn('[VJ] Audio load failed:', error);
  }
}

// MAIN LOOP
// Run each frame: read audio, update animations, and draw the three projection surfaces.
function draw() {
  background(0);
  updateAudio();
  updateMatrix();
  updateMoire();
  vjUpdateScan();
  let dt = constrain(deltaTime / 1000, 0, 0.05);
  vjUpdateTempo();
  vjEye.update(dt, eyeBPM);
  logAudio();
  for (let crawler of leftCrawlers) crawler.update(dt);
  for (let crawler of centerCrawlers) crawler.update(dt);
  for (let crawler of rightCrawlers) crawler.update(dt);
  if (showPhoto && referencePhoto) {
    push();
    translate(0, 0, -1);
    image(referencePhoto, -W / 2, -H / 2, W, H);
    pop();
  }
  leftMap.displaySketch(drawLeft, 0, 0, SW, SH);
  centerMap.displaySketch(drawCenter, 0, 0, CW, CH);
  rightMap.displaySketch(drawRight, 0, 0, SW, SH);
}

// AUDIO — read the playing song.
// Return true only when the music is ready and playing.
function vjMusicActive() {
  return musicReady && song.isPlaying();
}

// Read bass, mid, high, volume, and spectral change. Smooth the values used by the visuals.
function updateAudio() {
  let b = 0, m = 0, h = 0, v = 0, bFast = 0, motion = 0;
  rawVolume = 0;
  if (vjMusicActive()) {
    let spectrum = fft.analyze();
    b = getBandEnergy(spectrum, 35, 180);
    m = getBandEnergy(spectrum, 180, MID_HIGH);
    let fastSpectrum = highFFT.analyze();
    latestSpectrum = fastSpectrum;
    bFast = getBandEnergy(fastSpectrum, 35, 180);
    h = getHighEnergy(fastSpectrum);
    rawVolume = amp.getLevel();
    v = constrain(rawVolume / VOLUME_REFERENCE, 0, 1);
    motion = vjSpectralMotion(fastSpectrum);
  } else {
    previousShape = [];
  }
  bass = lerp(bass, b, SMOOTH);
  fastBass = lerp(fastBass, bFast, BASS_FAST_SMOOTH);
  mid = lerp(mid, m, SMOOTH);
  fastHigh = h; // Use the latest high value without extra smoothing.
  volume = lerp(volume, v, SMOOTH);
  soundMotion = lerp(soundMotion, motion, 0.4);
}

// Compare normalized FFT shapes from two frames to measure sound change, not just loudness.
function vjSpectralMotion(spectrum) {
  let binHz = getAudioContext().sampleRate / (2 * spectrum.length);
  let shape = [], sum = 0;
  for (let i = ceil(180 / binHz); i <= min(spectrum.length - 1, floor(8000 / binHz)); i++) {
    let value = sqrt(max(0, spectrum[i]));
    shape.push(value);
    sum += value * value;
  }
  if (sum <= 0.00000001) {
    previousShape = [];
    return 0;
  }
  let norm = sqrt(sum);
  let difference = 0;
  for (let i = 0; i < shape.length; i++) {
    shape[i] /= norm;
    if (previousShape.length === shape.length) {
      let change = shape[i] - previousShape[i];
      difference += change * change;
    }
  }
  let ready = previousShape.length === shape.length;
  previousShape = shape;
  if (!ready) return 0;
  return constrain(map(sqrt(difference), MOTION_LOW, MOTION_HIGH, 0, 1), 0, 1);
}

// Average the FFT values in a frequency range, then map the result in dB to 0-1.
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

// Convert the selected high band's dB value to a 0-1 value for the sweep trigger.
function getHighEnergy(spectrum) {
  let db = getHighBandDB(spectrum, HIGH_LOW, HIGH_MAX);
  return constrain(map(db, -80, -20, 0, 1), 0, 1);
}

// Find the RMS (root mean square) of the FFT values in a band and convert it to dB.
function getHighBandDB(spectrum, lowHz, highHz) {
  let nyquist = getAudioContext().sampleRate / 2;
  if (lowHz >= nyquist || highHz <= lowHz) return -120;
  let lo = constrain(ceil(lowHz / nyquist * spectrum.length), 0, spectrum.length - 1);
  let hi = constrain(floor(highHz / nyquist * spectrum.length), lo, spectrum.length - 1);
  let sum = 0;
  for (let i = lo; i <= hi; i++) {
    sum += spectrum[i] * spectrum[i];
  }
  let rms = sqrt(sum / (hi - lo + 1));
  return 20 * Math.log10(rms + 0.000001);
}

// MOIRE MOTION — gentle idle motion and a separate high-hit sweep.
// Move the sweep over time and start a new one when high energy rises enough between frames.
function updateMoire() {
  let active = vjMusicActive();
  highRise = active && highArmed ? max(0, fastHigh - lastHigh) : 0;
  highArmed = active;
  lastHigh = fastHigh;
  moireTime = millis() / 1000;
  if (sweepOn) {
    let elapsed = (millis() - lastSweep) / 1000;
    sweepX = elapsed * SWEEP_SPEED * 30;
    let p = constrain(elapsed / 0.12, 0, 1);
    sweepFade = (1 - cos(PI * p)) / 2;
    if (sweepX > SW + SWEEP_WIDTH) {
      sweepOn = false;
      sweepFade = 0;
    }
  }
  if (active && !sweepOn && highRise > HIGH_HIT_THRESHOLD) {
    if (LOG_AUDIO) console.log('[VJ] SWEEP: high rise ' + highRise.toFixed(3));
    startSweep();
  }
}

// Start the sweep at the left edge and reset its timer and fade.
function startSweep() {
  if (sweepOn) return;
  sweepOn = true;
  sweepX = 0; // Start at the visible edge instead of 95 px outside it.
  sweepFade = 0;
  lastSweep = millis();
}

// CENTER SCREEN — shrinking squares behind a living ASCII eye.
// Draw the matrix first, the ASCII eye on top, and the moving border last.
function drawCenter(pg) {
  pg.background(0);
  drawMatrix(pg);
  vjEye.display(pg);
  drawVJCrawlers(pg, centerCrawlers);
}

// SIDE SCREENS — fixed text mask.
// Draw NYU as white text on a black image and save its pixels for the stripe pattern.
function createNYUMask() {
  nyuMask = createGraphics(SW, SH);
  nyuMask.pixelDensity(1);
  nyuMask.background(0);
  nyuMask.push();
  nyuMask.fill(255);
  nyuMask.noStroke();
  nyuMask.textFont('sans-serif');
  nyuMask.textStyle(BOLD);
  nyuMask.textAlign(CENTER, CENTER);
  nyuMask.textSize(145);
  let scaleX = min(1, (SW - 20) / nyuMask.textWidth('WE DID IT!'));
  nyuMask.translate(SW / 2, SH / 2);
  nyuMask.scale(scaleX, 1);
  nyuMask.text('WE DID IT!', 0, 0);
  nyuMask.pop();
  nyuMask.loadPixels();
}

// Draw the left NYU pattern and its moving border.
function drawLeft(pg) {
  drawNYU(pg, 0);
  drawVJCrawlers(pg, leftCrawlers);
}
// Draw the right NYU pattern with an opposite wave phase and its moving border.
function drawRight(pg) {
  drawNYU(pg, PI); // Opposite wave phase.
  drawVJCrawlers(pg, rightCrawlers);
}
// Draw two stripe layers using the NYU mask. Sound motion bends the back; a sweep bends the front.
function drawNYU(pg, offset) {
  pg.background(0);
  pg.noStroke();
  // Layer 1: gently bent stripes slide from left to right.
  let drift = (moireTime * IDLE_MOTION) % GAP;
  // Spectral change bends the lines, without changing horizontal speed.
  let bendAmount = IDLE_MOTION * 0.5 + soundMotion * MOTION_BEND;
  let backMargin = GAP + bendAmount + 3;
  for (let x = -ceil(backMargin / GAP) * GAP; x < SW + backMargin; x += GAP) {
    for (let y = 0; y < SH; y += 4) {
      let bend = sin(y * 0.045 + offset);
      let movingX = x + drift + bend * bendAmount;
      let sampleX = constrain(floor(movingX), 0, SW - 1);
      let i = 4 * (y * SW + sampleX); // RGBA pixel index.
      let letter = nyuMask.pixels[i] / 255; // 0 outside, 1 inside.
      let thick = 2.5 + letter * 1.85;
      let light = 40 + letter * 155;
      vjFill(pg, BLUE, light);
      pg.rect(movingX - thick / 2, y, thick, 4.05);
    }
  }
  // Layer 2: curved stripes with a slightly different spacing.
  let margin = GAP2 + BASE_WAVE + SWEEP_AMPLITUDE + 3;
  for (let x = -margin; x < SW + margin; x += GAP2) {
    let d = abs(x - sweepX);
    let band = 0;
    if (sweepOn && d < SWEEP_WIDTH) {
      band = (1 + cos(PI * d / SWEEP_WIDTH)) / 2;
    }
    for (let y = 0; y < SH; y += 4) {
      let wave = sin(y * 0.045 + x * 0.025 + offset);
      let baseWave = wave * BASE_WAVE;
      let sweepWave = sin(y * 0.055 - d * 0.025 + offset);
      let sweepBoost = sweepWave * band * SWEEP_AMPLITUDE * sweepFade;
      let movingX = x + baseWave + sweepBoost;
      let sampleX = constrain(floor(movingX), 0, SW - 1);
      let i = 4 * (y * SW + sampleX);
      let letter = nyuMask.pixels[i] / 255;
      let thick = 0.55 + letter * 1.2;
      let light = 25 + letter * 190;
      vjFill(pg, YELLOW, light);
      pg.rect(movingX - thick / 2, y, thick, 4.05);
    }
  }

}

// Color helpers keep the RGB values in one place.
// Set the fill color using an RGB array and an opacity value.
function vjFill(pg, rgb, alpha) {
  pg.fill(rgb[0], rgb[1], rgb[2], alpha);
}
// Set the line color using an RGB array and an opacity value.
function vjStroke(pg, rgb, alpha) {
  pg.stroke(rgb[0], rgb[1], rgb[2], alpha);
}

// CONTROLS — playback, mapping and effect tests.
// Create the buttons and connect each button to its action.
function createControls() {
  panel = createDiv().id('controls');
  createButton('PLAY').parent(panel).mousePressed(playMusic);
  createButton('PAUSE').parent(panel).mousePressed(pauseMusic);
  createButton('STOP').parent(panel).mousePressed(stopMusic);
  createButton('CALIBRATE').parent(panel).mousePressed(calibrate);
  createButton('PHOTO').parent(panel).mousePressed(togglePhoto);
  createButton('SAVE MAP').parent(panel).mousePressed(saveMap);
  createButton('FULLSCREEN').parent(panel).mousePressed(vjToggleFullscreen);
  createButton('TEST SWEEP').parent(panel).mousePressed(startSweep);
  // These small arrow functions start a test pop or blink when clicked.
  createButton('TEST POP').parent(panel).mousePressed(() => popRandomCell(1));
  createButton('TEST BLINK').parent(panel).mousePressed(() => vjEye.startBlink());
  createButton('TEST SCAN').parent(panel).mousePressed(vjStartScan);
  status = createDiv('Loading music...').parent(panel);
  createDiv('F: fullscreen / H: hide controls / Esc: exit fullscreen').parent(panel);
}

// Clear saved audio changes, beat times, and the scan state before playback changes.
function vjResetAudioHistory() {
  lastTempoBeat = -1;
  beatIntervals = [];
  lastBass = fastBass = 0;
  lastHigh = fastHigh = 0;
  bassRise = highRise = 0;
  highArmed = false;
  rawVolume = 0;
  soundMotion = 0;
  previousShape = [];
  latestSpectrum = [];
  lastAudioLog = -10000;
  colorScanTime = -1;
}

// Wake the browser audio system, reset audio history, and play the loaded song.
async function playMusic() {
  if (!musicReady) {
    console.warn('[VJ] Music is not ready. Check ' + SONG_FILE);
    return;
  }
  try {
    await getAudioContext().resume();
    if (!song.isPlaying()) {
      vjResetAudioHistory();
      song.play();
      if (LOG_AUDIO) console.log('[VJ] PLAY requested. Audio context: ' + getAudioContext().state);
    }
  } catch (error) {
    console.warn('[VJ] Could not play music:', error);
  }
}

// Pause the song and clear saved audio history.
function pauseMusic() {
  if (musicReady && song.isPlaying()) song.pause();
  vjResetAudioHistory();
}

// Stop the song and clear saved audio history.
function stopMusic() {
  if (musicReady) song.stop();
  vjResetAudioHistory();
}

// Turn projection corner editing on or off.
function calibrate() { pMapper.toggleCalibration(); }
// Save the current projection positions to map.json.
function saveMap() { pMapper.save('map.json'); }
// Show or hide the reference photo and switch to its matching screen layout.
function togglePhoto() {
  showPhoto = !showPhoto;
  setLayout(showPhoto);
}
// Use the browser fullscreen API to enter or exit fullscreen mode.
async function vjToggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
    }
  } catch (error) {
    console.warn('[VJ] Fullscreen unavailable:', error);
  }
}

// Use F to toggle fullscreen and H to show or hide the controls.
function keyPressed() {
  if (key === 'f' || key === 'F') vjToggleFullscreen();
  if (key === 'h' || key === 'H') {
    if (panel.elt.style.display === 'none') panel.show();
    else panel.hide();
  }
}

// MAPPING PRESETS — library-specific code, not animation logic.
// The coordinates below match the reference photo approximately.
// Choose the corner coordinates for the photo layout or the normal layout.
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
// Convert screen coordinates into WEBGL and local quad coordinates, then load the new corners.
function setQuad(quad, corners) {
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
