// FINAL — VJ + PROJECTION MAPPING
// p5.js 2.x / p5.mapper / p5.sound


let pMapper, leftMap, centerMap, rightMap;
let song, fft, amp, referencePhoto, nyuMask;
let bass = 0, mid = 0, treble = 0, volume = 0;
let tunnelTime = 0, waveTime = 0;
let manual, bassSlider, midSlider, highSlider, status;
let panel;
let showPhoto = false;
let musicReady = false;
// Horizontal movement of layer 1.
let moireDrift = 0;

const W = 1200, H = 800;
const SW = 320, SH = 220; // Side artwork size.
const CW = 440, CH = 260; // Center artwork size.
const RINGS = 10;         // Number of tunnel circles.
const SPOKES = 60;        // Number of radial lines.
// Distance between lines in layer 1.
const GAP = 4;
// Distance between lines in layer 2.
// The small difference creates moire patterns.
const GAP2 = 6;
// Extra wave amplitude at full mid energy.
const WAVE = 4;
// Constant horizontal speed of layer 1.
const DRIFT_SPEED = 0.16;
// Base wave speed of layer 2.
const WAVE_SPEED = 0.038;

// Extra wave speed controlled by mid.
const MID_SPEED = 0.012;
const SMOOTH = 0.2;      // Smaller = smoother audio response.
const MIN_ALPHA = 20;    // Skull opacity when treble is zero.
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
    musicReady = true;
    status.html('Music ready. Press PLAY.');
  } catch (error) {
    status.html('Add club.mp3 or use MANUAL TEST.');
  }
}

function draw() {
  background(0);
  updateAudio();

  // Base speed + bass-reactive speed.
  tunnelTime = (tunnelTime + 0.003 + bass * 0.035) % 1;

  // Layer 1 moves at a constant speed.
  moireDrift = (moireDrift + DRIFT_SPEED) % GAP;

  // Layer 2 moves according to mid frequency.
  waveTime = (
    waveTime + WAVE_SPEED + mid * MID_SPEED
  ) % TWO_PI;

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
    m = getBandEnergy(spectrum, 180, 2500);
    h = getBandEnergy(spectrum, 2500, 10000);
    v = constrain(amp.getLevel() / 0.18, 0, 1);
  }
  bass = lerp(bass, b, SMOOTH);
  mid = lerp(mid, m, SMOOTH);
  treble = lerp(treble, h, SMOOTH);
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
  return constrain(map(db, -80, 0, 0, 1), 0, 1);
}

// CENTER SCREEN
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
  // Bass also controls line thickness.
  pg.strokeWeight(map(bass, 0, 1, 0.5, 2.2));
  let outer = sqrt(CW * CW + CH * CH) / 2;

  // Straight lines from center to outside.
  pg.stroke(255, 65);
  for (let i = 0; i < SPOKES; i++) {
    let angle = TWO_PI * i / SPOKES;
    pg.line(cos(angle)*8, sin(angle)*8, cos(angle)*outer, sin(angle)*outer);
  }
  // Circles get bigger as they move toward the viewer.
  for (let i = 0; i < RINGS; i++) {
    let z = (i / RINGS + tunnelTime) % 1;
    let radius = 8 * pow(outer / 8, z); // Perspective spacing.
    pg.stroke(255, 25 + 105 * sin(PI * z));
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
  pg.fill(57, 255, 20, map(treble, 0, 0.7, MIN_ALPHA, 255));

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

// SIDE SCREENS — NYU stripe mask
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

  // LAYER 1：MOVING STRAIGHT LINES
  for (let x = -GAP; x < SW + GAP; x += GAP) {

    // Move all lines horizontally.
    let movingX = x + moireDrift;

    // Keep the pixel index inside the canvas.
    let sampleX = constrain(floor(movingX), 0, SW - 1);

    for (let y = 0; y < SH; y += 4) {

      // Read the NYU mask.
      let i = 4 * (y * SW + sampleX);
      let letter = nyuMask.pixels[i] / 255;

      // Thicker lines inside the letters.
      let thick = 0.55 + letter * 1.05;

      // Line opacity.
      let light = 22 + letter * 70;

      pg.fill(57, 255, 20, light);

      pg.rect(
        movingX - thick / 2,
        y,
        thick,
        4.05
      );
    }
  }
  // LAYER 2：AUDIO REACTIVE WAVES
  for (
    let x = -GAP2 * 2;
    x < SW + GAP2 * 2;
    x += GAP2
  ) {

    for (let y = 0; y < SH; y += 4) {

      // 0.045 controls vertical wavelength.
      // 0.025 controls phase between lines.
      let wave = sin(
        y * 0.045 +
        x * 0.025 +
        waveTime +
        offset
      );

      // Mid controls wave amplitude.
      let movingX = x + wave * (1 + mid * WAVE);

      // Read the mask at the new position.
      let sampleX = constrain(floor(movingX), 0, SW - 1);
      let i = 4 * (y * SW + sampleX);
      let letter = nyuMask.pixels[i] / 255;

      // Mid controls the line thickness.
      let thick = 0.8 + letter * (0.9 + mid * 0.9);

      // Keep the brightness moderate.
      let light = 45 + letter * 90;

      pg.fill(57, 255, 20, light);

      pg.rect(
        movingX - thick / 2,
        y,
        thick,
        4.05
      );
    }
  }

  // Draw the original architectural border.
  drawFrame(pg, SW, SH);
}


// ARCHITECTURAL LINES — overall volume controls the frame.
function drawFrame(pg, w, h) {
  pg.noFill();
  pg.stroke(57, 255, 20, map(volume, 0, 1, 90, 230));
  pg.strokeWeight(map(volume, 0, 1, 1, 3));
  pg.rect(3, 3, w - 6, h - 6);
  pg.stroke(255, 120);
  pg.strokeWeight(1);
  pg.rect(7, 7, w - 14, h - 14);
}

// CONTROLS
function createControls() {
  panel = createDiv().id('controls');
  createButton('PLAY').parent(panel).mousePressed(playMusic);
  createButton('PAUSE').parent(panel).mousePressed(pauseMusic);
  createButton('STOP').parent(panel).mousePressed(stopMusic);
  createButton('CALIBRATE').parent(panel).mousePressed(calibrate);
  createButton('PHOTO').parent(panel).mousePressed(togglePhoto);
  createButton('SAVE MAP').parent(panel).mousePressed(saveMap);
  manual = createCheckbox('MANUAL TEST', true).parent(panel);
  bassSlider = createSlider(0, 100, 45).parent(createDiv('BASS ').parent(panel));
  midSlider = createSlider(0, 100, 50).parent(createDiv('MID ').parent(panel));
  highSlider = createSlider(0, 100, 75).parent(createDiv('HIGH ').parent(panel));
  status = createDiv('Loading music...').parent(panel);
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

// MAPPING PRESETS — library-specific code, not animation logic.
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
