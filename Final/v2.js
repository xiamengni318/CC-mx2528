// FINAL — Pitch Matrix / Gentle Motion + Audio HUD
// Based on the student's edited sketch.
let pMapper, leftMap, centerMap, rightMap;
let song, fft, highFFT, amp, referencePhoto, nyuMask;
let bass = 0, mid = 0, volume = 0;
let cells = [];
let fastBass = 0, lastBass = 0, lastPop = -10000;
let fastHigh = 0, lastHigh = 0;
let bassRise = 0, highRise = 0; // Actual changes used by the triggers.
let sweepX = 0, sweepOn = false, lastSweep = -10000;
let sweepFade = 0, moireTime = 0;
let audioHUD;
let highArmed = false; // Wait for a real audio frame before detecting a hit.
let vjEye, vjPitch;
let leftCrawlers = [], centerCrawlers = [], rightCrawlers = [];
let eyeBPM = 110, lastTempoBeat = -1, beatIntervals = [];
let panel, testMenu, status;
let showPhoto = false, musicReady = false;

const W = 1200, H = 800;
const SW = 320, SH = 220; // Side artwork size.
const CW = 440, CH = 260; // Center artwork size.
const GAP = 8;            // Layer 1 spacing in pixels.
const GAP2 = 5;         // Layer 2 spacing; small difference creates broad bands.
// ---- MOIRE: only sudden, strong high sounds start a sweep ----
const HIGH_HIT_THRESHOLD = 0.22; // Minimum sudden increase (0–1).
const SWEEP_SPEED = 10; // Pixels per frame at 30 FPS (420 px/sec).
const SWEEP_WIDTH = 125; // Half-width of the moving wave.
const SWEEP_AMPLITUDE = 36; // How far the lines bend.
const IDLE_MOTION = 8.5; // Back layer: rightward speed in px/sec and gentle bend (0 = still).
const BASE_WAVE = 5.5; // Small, static bend in the front layer.
const SMOOTH = 0.22; // Bass, mid and volume smoothing.
const MIN_ALPHA = 115; // Eye opacity when mid is zero.
const MID_HIGH = 1800;
const HIGH_SPLIT1 = 10000; // Sharp sound detection starts here (Hz).
const HIGH_SPLIT2 = 18000;
const HIGH_MAX = 18000;
const HIGH_FFT_SMOOTH = 0.35;

// ---- MATRIX: layout and perspective ----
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

// ---- BASS POP: sound trigger and animation ----
const BASS_HIT_THRESHOLD = 0.038; // Minimum rise between frames (0–1).
const BASS_MIN_LEVEL = 0.40; // Ignore very quiet bass changes.
const BASS_COOLDOWN = 40; // Minimum time between new pops, in ms.
const BASS_FAST_SMOOTH = 1; // Larger = faster response to a drum hit.
const POP_SCALE = 5.65; // Maximum size multiplier for a strong hit.
const POP_ATTACK = 0.1; // Seconds to expand.
const POP_RELEASE = 0.80; // Seconds to shrink back.
const POP_DELAY = 0.020; // Seconds between the nested squares' pops.

// ---- ONE COLOR PALETTE ----
const YELLOW = [255, 240, 0]; // Bright yellow: eye and front stripes.
const BLUE = [150, 50, 255];    // Your purple-blue: matrix and back stripes.
const SONG_FILE = 'club.mp3';

// ---- ASCII EYE ----
const EYE_STEP = 10;           // Distance between ASCII characters.
const EYE_HALF_WIDTH = 130;   // Half of the eye width in pixels.
const EYE_HALF_HEIGHT = 50;   // Height of the open eyelid above center.
const IRIS_RADIUS = 44;       // Iris radius in pixels.
const PUPIL_RADIUS = 17;      // Dark pupil radius.
const GAZE_DISTANCE = 42;     // Maximum left/right pupil travel.
const GAZE_BEATS = 8;         // Beats in one complete left-right cycle.
const BLINK_MIN = 3;          // Minimum time between blinks (seconds).
const BLINK_MAX = 8;          // Maximum time between blinks (seconds).
const BLINK_CLOSE = 0.2;     // Seconds to close the eyelids.
const BLINK_HOLD = 0.06;      // Seconds to stay closed.
const BLINK_OPEN = 0.4;      // Seconds to open the eyelids.
const DEFAULT_BPM = 110;      // Fallback tempo.

// ---- BORDER CRAWLERS ----
const CRAWLER_COUNT = 20;      // Independent segments on each screen.
const CRAWLER_INSET = 1;      // Distance from the edge in pixels.
const CRAWLER_MIN_LEN = 10;   // Shortest segment in pixels.
const CRAWLER_MAX_LEN = 105;   // Longest segment in pixels.
const CRAWLER_MIN_SPEED = 10; // Slowest speed in pixels/second.
const CRAWLER_MAX_SPEED = 250; // Fastest speed in pixels/second.

// ---- PITCH MATRIX ----
// Seven columns use fixed Do (C), not the key of the song.
const NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const NOTE_COLUMNS = [0,0.5,1,1.5,2,3,3.5,4,4.5,5,5.5,6];
const PITCH_MIN_HZ = 110; // Ignore deep kick / sub-bass.
const PITCH_MAX_HZ = 1200; // Focus on the main pitched sounds.
const PITCH_WINDOW = 4096; // Audio samples per analysis (about 85 ms at 48 kHz).
const PITCH_INTERVAL = 120; // Milliseconds between pitch checks.
const PITCH_MIN_RMS = 0.012; // Ignore very quiet audio.
const PITCH_MIN_CONFIDENCE = 0.80; // Higher = reject more noisy / mixed notes.
const PITCH_STABLE_COUNT = 3; // Consecutive matching notes before changing color.
const PITCH_HOLD_MS = 400; // Keep a note briefly through uncertain sounds.
const PITCH_FADE_SECONDS = 0.5; // Smooth color changes instead of instant switches.
const PITCH_COLOR_MIX = 0.70; // Maximum yellow mixed into one blue column.

// 2. MATRIX CELL CLASS
// One object = one group of squares at one grid position.
class MatrixCell {
  constructor(x, y, size, col) {
    this.col = col; // Note column, 0 to 6.
    this.x = x; // Center of the group.
    this.y = y;
    this.size = size; // Normal size of the largest square.
    this.depth = random(1); // Different starting depth for each group.
    this.popTime = -1; // -1 means no pop is running.
    this.popStrength = 0;

    // Far squares point slightly toward the center of the screen.
    this.vanishX = constrain((CW / 2 - x) * 0.08, -DEPTH_SHIFT, DEPTH_SHIFT);
    this.vanishY = constrain((CH / 2 - y) * 0.08, -DEPTH_SHIFT, DEPTH_SHIFT);
  }

  // Start a pop when a bass hit selects this object.
  triggerPop(strength) {
    this.popTime = 0;
    this.popStrength = constrain(strength, 0, 1);
  }

  // Update once per frame, not once per square.
  update(dt) {
    // Move from near to far: squares shrink instead of growing.
    // Add 1 before modulo so the result never becomes negative.
    this.depth = (this.depth - (MATRIX_SPEED + bass * MATRIX_BASS_SPEED) * dt + 1) % 1;

    if (this.popTime >= 0) {
      this.popTime += dt;
      let end = POP_ATTACK + POP_RELEASE + (SQUARE_LAYERS - 1) * POP_DELAY;
      if (this.popTime >= end) this.popTime = -1;
    }
  }

  // Calculate how much one square should expand.
  getPop(layer) {
    if (this.popTime < 0) return 0;

    // Each layer starts a little later than the one before it.
    let t = this.popTime - layer * POP_DELAY;
    if (t < 0) return 0;

    if (t < POP_ATTACK) {
      // Smooth but quick expansion, from 0 to 1.
      return sin(t / POP_ATTACK * HALF_PI) * this.popStrength;
    }

    // Slow recovery, from 1 back to 0.
    let recovery = constrain((t - POP_ATTACK) / POP_RELEASE, 0, 1);
    return pow(1 - recovery, 2) * this.popStrength;
  }

  // Draw the nested square outlines into the mapped canvas.
  display(pg) {
    pg.push();
    pg.translate(this.x, this.y);
    pg.rectMode(CENTER);
    pg.noFill();
    pg.strokeWeight(MATRIX_LINE_WEIGHT);

    // Pitch changes color; bass still controls size.
    let amount = vjPitch.amounts[this.col] * PITCH_COLOR_MIX;
    let rgb = [lerp(BLUE[0], YELLOW[0], amount),
      lerp(BLUE[1], YELLOW[1], amount),
      lerp(BLUE[2], YELLOW[2], amount)];
    // Four faint corner guides help suggest a 3D passage.
    vjStroke(pg, rgb, 45);
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sy = -1; sy <= 1; sy += 2) {
        pg.line(sx * this.size / 2, sy * this.size / 2,
          this.vanishX + sx * this.size * MIN_SCALE / 2,
          this.vanishY + sy * this.size * MIN_SCALE / 2);
      }
    }

    for (let i = 0; i < SQUARE_LAYERS; i++) {
      // z loops from 0 (far) to 1 (near), then starts over.
      let z = (i / SQUARE_LAYERS + this.depth) % 1;
      // Exponential spacing makes distant squares look crowded.
      let scale = MIN_SCALE * pow(1 / MIN_SCALE, z);
      // One layer after another expands when bass hits.
      let pop = this.getPop(i);
      let s = this.size * scale * (1 + pop * (POP_SCALE - 1));

      // Far centers move toward the local vanishing point.
      let x = this.vanishX * (1 - z);
      let y = this.vanishY * (1 - z);

      // Fade at both ends so a recycled square never jumps in brightness.
      let fadeIn = constrain(z / 0.12, 0, 1);
      let fadeOut = constrain((1 - z) / 0.12, 0, 1);
      let alpha = map(z, 0, 1, 28, MATRIX_ALPHA) * min(fadeIn, fadeOut);
      vjStroke(pg, rgb, alpha);
      pg.rect(x, y, s, s);
    }
    pg.pop();
  }
}

// Make a regular grid of independent square groups.
function createSquareMatrix() {
  cells = [];
  let cellW = (CW - MATRIX_MARGIN * 2) / MATRIX_COLS;
  let cellH = (CH - MATRIX_MARGIN * 2) / MATRIX_ROWS;
  let size = min(cellW, cellH) * MATRIX_FILL;
  for (let row = 0; row < MATRIX_ROWS; row++) {
    for (let col = 0; col < MATRIX_COLS; col++) {
      let x = MATRIX_MARGIN + cellW * (col + 0.5);
      let y = MATRIX_MARGIN + cellH * (row + 0.5);
      cells.push(new MatrixCell(x, y, size, col));
    }
  }
}

// Select an idle group at random, so active animations can finish.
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

function updateMatrix() {
  // Use elapsed seconds, so speed stays similar at different frame rates.
  let dt = constrain(deltaTime / 1000, 0, 0.05);
  // Look for sudden increases, not just a constant loud bass.
  bassRise = max(0, fastBass - lastBass);
  lastBass = fastBass;

  if (bassRise > BASS_HIT_THRESHOLD && fastBass > BASS_MIN_LEVEL &&
      millis() - lastPop >= BASS_COOLDOWN) {
    // Even small detected hits have a visible pop.
    let strength = map(bassRise, BASS_HIT_THRESHOLD, 0.20, 0.5, 1, true);
    popRandomCell(strength);
    lastPop = millis();
    // The same detected hit is also used to estimate tempo.
    if (vjMusicActive()) vjRecordBeat(lastPop);
  }

  for (let cell of cells) cell.update(dt);
}

function drawMatrix(pg) {
  for (let cell of cells) cell.display(pg);
}

// 3. ASCII EYE CLASS
// One object stores the eyelids, iris, gaze and blink timer.
class AsciiEye {
  constructor() {
    this.open = 1;
    this.look = 0;
    this.phase = 0;
    this.blinkTime = -1;
    this.wait = random(BLINK_MIN, BLINK_MAX);
  }

  startBlink() {
    if (this.blinkTime < 0) this.blinkTime = 0;
  }

  update(dt, bpm) {
    // BPM / 60 gives beats per second.
    // Eight beats make one slow left-right movement.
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
        // Cosine eases the eyelid from open (1) to closed (0).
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

  display(pg) {
    pg.push();
    pg.translate(CW / 2, CH / 2);
    pg.textFont('monospace');
    pg.textAlign(CENTER, CENTER);
    pg.textSize(EYE_STEP + 0.7);
    pg.noStroke();
    let alpha = map(mid, 0, 1, MIN_ALPHA, 255);

    // Draw on a grid. Only characters inside the eyelids are visible.
    for (let x = -EYE_HALF_WIDTH; x <= EYE_HALF_WIDTH; x += EYE_STEP) {
      // An almond shape: high in the middle, narrow at both corners.
      let u = x / EYE_HALF_WIDTH;
      let lid = EYE_HALF_HEIGHT * pow(max(0, 1 - u * u), 1.05) * this.open;
      for (let row = -ceil(EYE_HALF_HEIGHT / EYE_STEP); row <= ceil(EYE_HALF_HEIGHT / EYE_STEP); row++) {
        let y = row * EYE_STEP;
        if (abs(y) > lid + EYE_STEP / 2) continue;
        let r = sqrt(pow(x - this.look, 2) + y * y);
        let ch = '';
        let opacity = alpha;

        // Draw both eyelids, including a single line when closed.
        if (abs(abs(y) - lid) <= EYE_STEP / 2) {
          ch = y < 0 ? '#' : '+';
        } else if (r < PUPIL_RADIUS) {
          // Leave a dark pupil and a tiny catchlight.
          if (dist(x, y, this.look - 8, -8) < 6) ch = '*';
        } else if (r < IRIS_RADIUS) {
          // Radial marks make the iris look detailed.
          let a = atan2(y, x - this.look);
          ch = r > IRIS_RADIUS - EYE_STEP ? '@' :
            (sin(a * 17 + r * 0.3) > 0 ? '1' : '0');
        } else {
          // Sparse ASCII marks suggest the whites of the eye.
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

// 4. TEMPO ESTIMATE
// Save recent beat intervals and use the middle value (median).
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

function vjUpdateTempo() {
  // Use a fallback until enough valid beats have been detected.
  let target = DEFAULT_BPM;
  if (vjMusicActive() && beatIntervals.length >= 3 &&
      millis() - lastTempoBeat < 2500) {
    let sorted = beatIntervals.slice().sort((a, b) => a - b);
    let n = sorted.length;
    let interval = sorted[floor(n / 2)];
    if (n % 2 === 0) interval = (interval + sorted[n / 2 - 1]) / 2;
    target = constrain(60000 / interval, 50, 180);
  }
  // Avoid sudden changes in gaze speed.
  eyeBPM = lerp(eyeBPM, target, 0.05);
}

// 5. BORDER CRAWLER CLASS
// The rectangle is treated as one continuous clockwise path.
class BorderCrawler {
  constructor(w, h, index) {
    this.w = w - CRAWLER_INSET * 2;
    this.h = h - CRAWLER_INSET * 2;
    this.perimeter = 2 * (this.w + this.h);
    this.position = index * this.perimeter / CRAWLER_COUNT + random(20);
    this.length = random(CRAWLER_MIN_LEN, CRAWLER_MAX_LEN);
    this.speed = random(CRAWLER_MIN_SPEED, CRAWLER_MAX_SPEED);
    this.rgb = index % 3 === 0 ? BLUE : YELLOW;
  }

  update(dt) {
    this.position = (this.position + this.speed * dt) % this.perimeter;
  }

  // Convert distance along the border to an x/y point.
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

  display(pg) {
    pg.push();
    pg.noFill();
    pg.strokeWeight(map(volume, 0, 1, 1.2, 2.1));
    vjStroke(pg, this.rgb, 185);
    // Small steps let a segment bend around a corner.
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

function buildVJCrawlers(w, h) {
  let result = [];
  for (let i = 0; i < CRAWLER_COUNT; i++) {
    result.push(new BorderCrawler(w, h, i));
  }
  return result;
}

function drawVJCrawlers(pg, list) {
  for (let crawler of list) crawler.display(pg);
}

// 6. PITCH MATRIX CLASS
// Read a waveform, find a repeating period, and turn it into a note.
// No microphone or AI model is needed: we read the playing music itself.
class PitchMatrix {
  constructor() {
    this.analyser = null;
    this.samples = new Float32Array(PITCH_WINDOW);
    this.amounts = []; // One smooth color value for each column.
    for (let i = 0; i < MATRIX_COLS; i++) this.amounts.push(0);
    this.note = -1; // -1 means no reliable note.
    this.candidate = -1;
    this.matches = 0;
    this.lastCheck = -10000;
    this.lastValid = -10000;
  }

  connect(source) {
    // Web Audio analyser has its own window; existing FFT is not changed.
    let ctx = getAudioContext();
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = PITCH_WINDOW;
    this.sampleRate = ctx.sampleRate;
    // This branch only measures the song. Do not connect it to speakers.
    source.connect(this.analyser);
  }

  clearNote() {
    this.note = -1;
    this.candidate = -1;
    this.matches = 0;
    this.lastValid = -10000;
  }

  update(dt) {
    let now = millis();
    if (testMenu.value() !== 'auto') {
      // A manual note lets you test the matrix without any music.
      this.note = Number(testMenu.value());
      this.candidate = -1;
      this.matches = 0;
      this.lastValid = -10000;
    } else if (this.analyser && vjMusicActive()) {
      if (now - this.lastCheck >= PITCH_INTERVAL) {
        this.lastCheck = now;
        this.analyser.getFloatTimeDomainData(this.samples);
        let result = vjEstimatePitch(this.samples, this.sampleRate);
        if (result.hz > 0 && result.confidence >= PITCH_MIN_CONFIDENCE) {
          let midi = Math.round(69 + 12 * Math.log2(result.hz / 440));
          let note = ((midi % 12) + 12) % 12; // Ignore octave, keep note name.
          if (note === this.candidate) this.matches++;
          else { this.candidate = note; this.matches = 1; }
          if (this.matches >= PITCH_STABLE_COUNT) {
            this.note = note;
            this.lastValid = now;
          }
        } else {
          this.candidate = -1;
          this.matches = 0;
        }
        if (now - this.lastValid > PITCH_HOLD_MS) this.note = -1;
      }
    } else {
      this.clearNote();
    }

    // C# is between C and D, so each column gets half the color.
    // Natural notes have a whole column. No note means all blue.
    let col = this.note < 0 ? -10 : NOTE_COLUMNS[this.note];
    for (let i = 0; i < MATRIX_COLS; i++) {
      let target = max(0, 1 - abs(i - col));
      this.amounts[i] = lerp(this.amounts[i], target,
        constrain(dt / PITCH_FADE_SECONDS, 0, 1));
    }
  }

}

// Estimate a single repeating pitch from a waveform.
// A YIN-style normalized difference finds a period, not the loudest FFT bin.
// Mixed music can be ambiguous, so uncertain results are ignored.
function vjEstimatePitch(samples, sampleRate) {
  // Reduce the number of samples to keep the drawing loop fast.
  let step = 4;
  let rate = sampleRate / step;
  let data = [];
  let sum = 0, energy = 0;
  for (let i = 0; i + step <= samples.length; i += step) {
    let value = 0;
    for (let j = 0; j < step; j++) value += samples[i + j];
    value /= step;
    data.push(value);
    sum += value;
    energy += value * value;
  }
  let mean = sum / data.length;
  if (Math.sqrt(Math.max(0, energy / data.length - mean * mean)) < PITCH_MIN_RMS)
    return {hz: 0, confidence: 0};

  // Lag = how many samples apart two repeating patterns are.
  let minLag = Math.max(2, Math.floor(rate / PITCH_MAX_HZ));
  let maxLag = Math.min(Math.ceil(rate / PITCH_MIN_HZ), Math.floor(data.length / 2));
  let window = data.length - maxLag;
  let differences = [1];
  let running = 0;
  for (let lag = 1; lag <= maxLag; lag++) {
    let diff = 0;
    for (let i = 0; i < window; i++) {
      let d = data[i] - data[i + lag];
      diff += d * d;
    }
    running += diff;
    differences[lag] = running > 0 ? diff * lag / running : 1;
  }

  // Pick the first clear low point, not a later multiple of the period.
  let chosen = -1;
  for (let lag = minLag; lag <= maxLag; lag++) {
    if (differences[lag] < 1 - PITCH_MIN_CONFIDENCE) {
      while (lag < maxLag && differences[lag + 1] < differences[lag]) lag++;
      chosen = lag;
      break;
    }
  }
  if (chosen < 0) return {hz: 0, confidence: 0};

  // Fit a small curve around the low point for better frequency accuracy.
  let period = chosen;
  if (chosen > 1 && chosen < maxLag) {
    let a = differences[chosen - 1];
    let b = differences[chosen];
    let c = differences[chosen + 1];
    let denominator = a - 2 * b + c;
    if (denominator !== 0) period += constrain(0.5 * (a - c) / denominator, -0.5, 0.5);
  }
  let hz = rate / period;
  if (hz < PITCH_MIN_HZ || hz > PITCH_MAX_HZ) return {hz: 0, confidence: 0};
  return {hz: hz, confidence: constrain(1 - differences[chosen], 0, 1)};
}

// 7. SETUP
function setup() {
  pixelDensity(1);
  createCanvas(W, H, WEBGL).id('vjCanvas');
  frameRate(30);
  // A 2D text layer works without loading a WEBGL font.
  audioHUD = createGraphics(W, 60);
  audioHUD.pixelDensity(1);
  audioHUD.textFont('monospace');

  // Three surfaces; each has four draggable corners.
  pMapper = createProjectionMapper(this);
  leftMap = pMapper.createQuadMap(SW, SH, 12, 8);
  centerMap = pMapper.createQuadMap(CW, CH, 12, 8);
  rightMap = pMapper.createQuadMap(SW, SH, 12, 8);
  pMapper.moveAll();
  setLayout(false);

  vjPitch = new PitchMatrix();
  createSquareMatrix();
  vjEye = new AsciiEye();
  leftCrawlers = buildVJCrawlers(SW, SH);
  centerCrawlers = buildVJCrawlers(CW, CH);
  rightCrawlers = buildVJCrawlers(SW, SH);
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
    // If pitch analysis fails, the rest of the VJ still works.
    try { vjPitch.connect(song); }
    catch (error) {
      vjPitch.analyser = null;
      console.warn('Pitch analyser unavailable:', error);
    }
    musicReady = true;
    status.html('Music ready. Press PLAY.');
  } catch (error) {
    status.html('Add ' + SONG_FILE + ' or use MANUAL TEST.');
  }
}

// 8. MAIN LOOP
function draw() {
  background(0);
  updateAudio();

  // Update matrix depth and detect bass pops.
  updateMatrix();
  // Update both side screens only once per frame.
  updateMoire();
  let dt = constrain(deltaTime / 1000, 0, 0.05);
  vjUpdateTempo();
  vjEye.update(dt, eyeBPM);
  vjPitch.update(dt);
  for (let crawler of leftCrawlers) crawler.update(dt);
  for (let crawler of centerCrawlers) crawler.update(dt);
  for (let crawler of rightCrawlers) crawler.update(dt);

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
  //drawAudioHUD();
}

// 9. AUDIO — read the song only when automatic mode is selected.
function vjMusicActive() {
  return testMenu.value() === 'auto' && musicReady && song.isPlaying();
}

function updateAudio() {
  let b = 0, m = 0, h = 0, v = 0, bFast = 0;
  if (vjMusicActive()) {
    let spectrum = fft.analyze();
    b = getBandEnergy(spectrum, 35, 180);
    m = getBandEnergy(spectrum, 180, MID_HIGH);
    let fastSpectrum = highFFT.analyze();
    bFast = getBandEnergy(fastSpectrum, 35, 180);
    h = getHighEnergy(fastSpectrum);
    v = constrain(amp.getLevel() / 0.18, 0, 1);
  }
  bass = lerp(bass, b, SMOOTH);
  fastBass = lerp(fastBass, bFast, BASS_FAST_SMOOTH);
  mid = lerp(mid, m, SMOOTH);
  fastHigh = h; // Use the latest high value without extra smoothing.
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

// Only 4–16 kHz can trigger the side-screen wave.
// The internal dB conversion normalizes energy; no dB controls are needed.
function getHighEnergy(spectrum) {
  let b = getHighBandDB(spectrum, HIGH_SPLIT1, HIGH_SPLIT2);
  let c = getHighBandDB(spectrum, HIGH_SPLIT2, HIGH_MAX);
  return constrain(map(max(b, c), -80, -20, 0, 1), 0, 1);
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

// 10. MOIRE MOTION — gentle idle motion and a separate high-hit sweep.
function updateMoire() {
  let active = vjMusicActive();
  // The same value is used for both the trigger and the HUD.
  highRise = active && highArmed ? max(0, fastHigh - lastHigh) : 0;
  highArmed = active;
  lastHigh = fastHigh;

  // A slow shared phase. It does not depend on the music.
  moireTime = millis() / 1000;

  // Use real elapsed time instead of counting frames.
  if (sweepOn) {
    let elapsed = (millis() - lastSweep) / 1000;
    sweepX = elapsed * SWEEP_SPEED * 30;
    // Ease the wave in at the left edge (not a sudden flash).
    let p = constrain(elapsed / 0.12, 0, 1);
    sweepFade = (1 - cos(PI * p)) / 2;
    if (sweepX > SW + SWEEP_WIDTH) {
      sweepOn = false;
      sweepFade = 0;
    }
  }

  // One threshold. Do not queue or restart a sweep that is already running.
  if (active && !sweepOn && highRise > HIGH_HIT_THRESHOLD) {
    startSweep();
  }
}

function startSweep() {
  if (sweepOn) return;
  sweepOn = true;
  sweepX = 0; // Start at the visible edge instead of 95 px outside it.
  sweepFade = 0;
  lastSweep = millis();
}

// Audio readout: inside the canvas, below the projection surfaces.
function drawAudioHUD() {
  audioHUD.clear();
  audioHUD.noStroke();
  audioHUD.fill(57, 255, 20, 153); // Neon green, 60% opacity.
  audioHUD.textAlign(CENTER, CENTER);
  audioHUD.textSize(12);
  audioHUD.text(
    'LOW ' + bass.toFixed(2) + '   MID ' + mid.toFixed(2) +
    '   HIGH ' + fastHigh.toFixed(2), W / 2, 16);
  audioHUD.text(
    'LOW RISE ' + bassRise.toFixed(3) + ' / ' + BASS_HIT_THRESHOLD.toFixed(3) +
    '     HIGH RISE ' + highRise.toFixed(3) + ' / ' + HIGH_HIT_THRESHOLD.toFixed(3),
    W / 2, 34);

  // Draw the transparent 2D layer in front of the WEBGL scene.
  push();
  resetMatrix();
  imageMode(CORNER);
  noTint();
  let gl = drawingContext;
  let depthWasOn = gl.isEnabled(gl.DEPTH_TEST);
  gl.disable(gl.DEPTH_TEST);
  image(audioHUD, -W / 2, H / 2 - 70);
  if (depthWasOn) gl.enable(gl.DEPTH_TEST);
  pop();
}

// 11. CENTER SCREEN — shrinking squares behind a living ASCII eye.
function drawCenter(pg) {
  pg.background(0);
  drawMatrix(pg);
  vjEye.display(pg);
  drawVJCrawlers(pg, centerCrawlers);
}

// 12. SIDE SCREENS — fixed NYU text mask.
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
  let scaleX = min(1, (SW - 20) / nyuMask.textWidth('NYU'));
  nyuMask.translate(SW / 2, SH / 2);
  nyuMask.scale(scaleX, 1);
  nyuMask.text('NYU', 0, 0);
  nyuMask.pop();
  nyuMask.loadPixels();
}

function drawLeft(pg) {
  drawNYU(pg, 0);
  drawVJCrawlers(pg, leftCrawlers);
}
function drawRight(pg) {
  drawNYU(pg, PI); // Opposite wave phase.
  drawVJCrawlers(pg, rightCrawlers);
}
function drawNYU(pg, offset) {
  pg.background(0);
  pg.noStroke();

  // Layer 1: gently bent stripes slide from left to right.
  let drift = (moireTime * IDLE_MOTION) % GAP;
  let backMargin = GAP + IDLE_MOTION * 2;
  for (let x = -ceil(backMargin / GAP) * GAP; x < SW + backMargin; x += GAP) {
    for (let y = 0; y < SH; y += 4) {
      let bend = sin(y * 0.045 + offset);
      let movingX = x + drift + bend * IDLE_MOTION * 0.5;
      let sampleX = constrain(floor(movingX), 0, SW - 1);
      let i = 4 * (y * SW + sampleX); // RGBA pixel index.
      let letter = nyuMask.pixels[i] / 255; // 0 outside, 1 inside.
      let thick = 1 + letter * 1.45;
      let light = 90 + letter * 105;
      vjFill(pg, BLUE, light);
      pg.rect(movingX - thick / 2, y, thick, 4.05);
    }
  }

  // Layer 2: curved stripes with a slightly different spacing.
  // Extend the loop so bent lines can enter from outside the screen.
  let margin = GAP2 + BASE_WAVE + SWEEP_AMPLITUDE + 3;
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
      let wave = sin(y * 0.045 + x * 0.025 + offset);
      let baseWave = wave * BASE_WAVE;

      // The moving band bends the stripes, without a bright flash.
      let sweepWave = sin(y * 0.055 - d * 0.025 + offset);
      let sweepBoost = sweepWave * band * SWEEP_AMPLITUDE * sweepFade;
      let movingX = x + baseWave + sweepBoost;

      // Read the letter mask at the actual line position.
      let sampleX = constrain(floor(movingX), 0, SW - 1);
      let i = 4 * (y * SW + sampleX);
      let letter = nyuMask.pixels[i] / 255;

      // Keep the original NYU contrast and thin line style.
      let thick = 0.55 + letter * 1.2;
      let light = 25 + letter * 190;
      vjFill(pg, YELLOW, light);
      pg.rect(movingX - thick / 2, y, thick, 4.05);
    }
  }

}

// Color helpers keep the RGB values in one place.
function vjFill(pg, rgb, alpha) {
  pg.fill(rgb[0], rgb[1], rgb[2], alpha);
}
function vjStroke(pg, rgb, alpha) {
  pg.stroke(rgb[0], rgb[1], rgb[2], alpha);
}

// 13. CONTROLS — one test menu, with individual effect buttons.
function createControls() {
  panel = createDiv().id('controls');
  createButton('PLAY').parent(panel).mousePressed(playMusic);
  createButton('PAUSE').parent(panel).mousePressed(pauseMusic);
  createButton('STOP').parent(panel).mousePressed(stopMusic);
  createButton('CALIBRATE').parent(panel).mousePressed(calibrate);
  createButton('PHOTO').parent(panel).mousePressed(togglePhoto);
  createButton('SAVE MAP').parent(panel).mousePressed(saveMap);
  createButton('TEST SWEEP').parent(panel).mousePressed(startSweep);
  createButton('TEST POP').parent(panel).mousePressed(() => popRandomCell(1));
  createButton('TEST BLINK').parent(panel).mousePressed(() => vjEye.startBlink());

  testMenu = createSelect().parent(createDiv('MANUAL TEST ').parent(panel));
  testMenu.option('Auto / Music', 'auto');
  testMenu.option('Idle / No note', '-1');
  for (let i = 0; i < NOTE_NAMES.length; i++) {
    testMenu.option(NOTE_NAMES[i], String(i));
  }
  testMenu.selected('auto');
  testMenu.changed(() => {
    if (testMenu.value() !== 'auto') pauseMusic();
    vjPitch.clearNote();
  });
  status = createDiv('Loading music...').parent(panel);
  createDiv('H: hide / show controls').parent(panel);
}

function vjResetAudioHistory() {
  lastTempoBeat = -1;
  beatIntervals = [];
  lastBass = fastBass = 0;
  lastHigh = fastHigh = 0;
  bassRise = highRise = 0;
  highArmed = false;
  vjPitch.clearNote();
}

async function playMusic() {
  if (!musicReady) return;
  await getAudioContext().resume();
  testMenu.selected('auto');
  if (!song.isPlaying()) {
    vjResetAudioHistory();
    song.play();
  }
}

function pauseMusic() {
  if (musicReady && song.isPlaying()) song.pause();
  vjResetAudioHistory();
}

function stopMusic() {
  if (musicReady) song.stop();
  vjResetAudioHistory();
}

function calibrate() { pMapper.toggleCalibration(); }
function saveMap() { pMapper.save('map.json'); }
function togglePhoto() {
  showPhoto = !showPhoto;
  setLayout(showPhoto);
}
function keyPressed() {
  if (key === 'h' || key === 'H') {
    if (panel.elt.style.display === 'none') panel.show();
    else panel.hide();
  }
}

// 14. MAPPING PRESETS — library-specific code, not animation logic.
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
