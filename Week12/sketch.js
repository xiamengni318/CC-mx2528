// Your online sound model URL.
let modelURL = "https://teachablemachine.withgoogle.com/models/PC2J0cvN2/";
// Store the sound classifier.
let classifier;
// Store the current sound label.
let predictedLabel = "LISTENING...";
// Store the confidence score.
let confidence = 0;
// Use the exact labels from your sound model.
let CHEER_LABEL = "Cheering";
let CLAP_LABEL = "Applause";

// Minimum confidence needed to trigger an effect.
let CONFIDENCE_THRESHOLD = 0.75;
// Wait time before another cheer event.
let CHEER_COOLDOWN = 2000;
// Wait time before another clap event.
let CLAP_COOLDOWN = 2500;
// Store the last trigger time.
let lastCheerTime = -10000;
let lastClapTime = -10000;

// Size of the cube.
let CUBE_SIZE = 150;
// Rotation speed on the X axis.
let CUBE_ROTATION_X = 0.008;
// Rotation speed on the Y axis.
let CUBE_ROTATION_Y = 0.012;
// Transparency of the white cube.
let CUBE_TRANSPARENCY = 35;
// Thickness of the white outline.
let CUBE_STROKE_WEIGHT = 2;

// Color of the status text.
let STATUS_COLOR = "#39FF14";
// Size of the status text.
let STATUS_SIZE = 24;
// Distance of the text from the center.
let STATUS_Y = 0;

// Store all confetti pieces.
let confetti = [];
// Store all flowers.
let flowers = [];
// Number of confetti pieces in one event.
let CONFETTI_AMOUNT = 220;
// Number of flowers in one event.
let FLOWER_AMOUNT = 50;

// Colors of the confetti.
let CONFETTI_COLORS = [
  "#FF3B8D",
  "#FFD43B",
  "#38D9FF",
  "#A78BFA",
  "#7CFF6B",
  "#FF884D",
  "#FFFFFF"
];

// Colors of the flowers.
let FLOWER_COLORS = [
  "#FF8FB1",
  "#FFD6E0",
  "#D9A7FF",
  "#FFF0A6",
  "#FFFFFF"
];

// Store the time when cheering is detected.
let shakeStartTime = -10000;
// How long the screen shakes.
let SHAKE_DURATION = 800;
// How strong the screen shakes.
let SHAKE_INTENSITY = 12;

async function setup() {
  // Create a full-screen 3D canvas.
  createCanvas(windowWidth, windowHeight, WEBGL);
  // Use a simple font.
  textFont("sans-serif");
  // Center the text.
  textAlign(CENTER, CENTER);
  try {
    // Load the Teachable Machine sound model.
    classifier = await ml5.soundClassifier(modelURL);
    // Print a message when the model is ready.
    console.log("Sound model loaded!");
    // Start listening to the microphone.
    classifier.classifyStart(gotResult);
    // Show the listening message.
    predictedLabel = "LISTENING...";
  } catch (error) {
    // Print the error in the console.
    console.error("Model loading error:", error);
    // Show an error message.
    predictedLabel = "MODEL ERROR";
  }
}


function draw() {
  // Keep the background completely black.
  background(0);
  // Calculate the screen shake.
  let elapsedShake = millis() - shakeStartTime;
  // Set the shake strength.
  let shakeAmount = 0;
  // Shake only during the cheer animation.
  if (elapsedShake < SHAKE_DURATION) {
    // Make the shaking slowly disappear.
    shakeAmount = map(
      elapsedShake,
      0,
      SHAKE_DURATION,
      SHAKE_INTENSITY,
      0
    );
  }

  // Create a random horizontal shake.
  let shakeX = random(-shakeAmount, shakeAmount);
  // Create a random vertical shake.
  let shakeY = random(-shakeAmount, shakeAmount);
  // Start moving the whole visual scene.
  push();
  // Move the scene to create the shake effect.
  translate(shakeX, shakeY, 0);
  // Draw the 3D cube.
  drawCube();
  // Change to a top-left coordinate system for 2D effects.
  push();
  // Move the origin from the center to the top-left corner.
  translate(-width / 2, -height / 2);
  // Update and draw confetti.
  updateAndDrawConfetti();
  // Update and draw flowers.
  updateAndDrawFlowers();
  // Return to the center coordinate system.
  pop();
  // Draw the status text in the center.
  drawStatus();
  // Finish moving the visual scene.
  pop();
}

function gotResult(results) {
  // Stop if there are no results.
  if (!results || results.length === 0) {
    return;
  }
  // Get the most confident sound label.
  predictedLabel = results[0].label;
  // Get the confidence score.
  confidence = results[0].confidence;
  // Convert the label to lowercase.
  let detectedLabel = predictedLabel.trim().toLowerCase();
  // Get the current time.
  let currentTime = millis();

  // Check if cheering is detected.
  if (
    detectedLabel === CHEER_LABEL.toLowerCase() &&
    confidence >= CONFIDENCE_THRESHOLD &&
    currentTime - lastCheerTime > CHEER_COOLDOWN
  ) {
    // Start the screen shake.
    shakeStartTime = currentTime;
    // Save the trigger time.
    lastCheerTime = currentTime;
    // Print a message.
    console.log("CHEERING DETECTED!");
  }

  // Check if clapping is detected.
  if (
    detectedLabel === CLAP_LABEL.toLowerCase() &&
    confidence >= CONFIDENCE_THRESHOLD &&
    currentTime - lastClapTime > CLAP_COOLDOWN
  ) {
    // Create falling confetti.
    createConfetti();
    // Create falling flowers.
    createFlowers();
    // Save the trigger time.
    lastClapTime = currentTime;
    // Print a message.
    console.log("CLAPPING DETECTED!");
  }
}

function drawCube() {
  // Start drawing the cube.
  push();
  // Set the white outline color.
  stroke(255, 255, 255, 230);
  // Set the outline thickness.
  strokeWeight(CUBE_STROKE_WEIGHT);
  // Set the transparent white fill.
  fill(255, 255, 255, CUBE_TRANSPARENCY);
  // Rotate around the X axis.
  rotateX(frameCount * CUBE_ROTATION_X);
  // Rotate around the Y axis.
  rotateY(frameCount * CUBE_ROTATION_Y);
  // Draw the 3D cube.
  box(CUBE_SIZE);
  // Finish drawing the cube.
  pop();
}

function createConfetti() {
  // Create many confetti pieces.
  for (let i = 0; i < CONFETTI_AMOUNT; i++) {
    // Add one piece to the array.
    confetti.push({
      // Random horizontal position.
      x: random(width),
      // Start above the screen.
      y: random(-height, -20),
      // Random width.
      w: random(6, 14),
      // Random height.
      h: random(10, 24),
      // Falling speed.
      speed: random(2, 6),
      // Horizontal movement.
      drift: random(-1.5, 1.5),
      // Starting rotation.
      rotation: random(TWO_PI),
      // Rotation speed.
      rotationSpeed: random(-0.12, 0.12),
      // Random color.
      color: random(CONFETTI_COLORS),
      // Choose a rectangle or circle.
      shape: random() > 0.25
    });
  }
}

// Draw and update all confetti.
function updateAndDrawConfetti() {
  // Go through every confetti piece.
  for (let i = confetti.length - 1; i >= 0; i--) {
    // Get the current piece.
    let piece = confetti[i];
    // Move the piece down.
    piece.y += piece.speed;
    // Move the piece sideways.
    piece.x += piece.drift + sin(frameCount * 0.04 + i) * 0.8;
    // Rotate the piece.
    piece.rotation += piece.rotationSpeed;
    // Start drawing the piece.
    push();
    // Move to its position.
    translate(piece.x, piece.y);
    // Apply rotation.
    rotate(piece.rotation);
    // Set its color.
    fill(piece.color);
    // Remove the outline.
    noStroke();
    // Draw a rectangle or circle.
    if (piece.shape) {
      // Draw a rectangle.
      rectMode(CENTER);
      rect(0, 0, piece.w, piece.h);
    } else {
      // Draw a circle.
      circle(0, 0, piece.w);
    }
    // Finish drawing the piece.
    pop();
    // Remove pieces below the screen.
    if (piece.y > height + 30) {
      confetti.splice(i, 1);
    }
  }
}

function createFlowers() {
  // Create many flowers.
  for (let i = 0; i < FLOWER_AMOUNT; i++) {
    // Add one flower to the array.
    flowers.push({
      // Random horizontal position.
      x: random(width),
      // Start above the screen.
      y: random(-height, -20),
      // Flower size.
      size: random(10, 22),
      // Falling speed.
      speed: random(1.2, 3),
      // Horizontal movement.
      drift: random(-1, 1),
      // Starting rotation.
      rotation: random(TWO_PI),
      // Rotation speed.
      rotationSpeed: random(-0.04, 0.04),
      // Random flower color.
      color: random(FLOWER_COLORS)
    });
  }
}


// Draw and update all flowers.
function updateAndDrawFlowers() {
  // Go through every flower.
  for (let i = flowers.length - 1; i >= 0; i--) {
    // Get the current flower.
    let flower = flowers[i];
    // Move the flower down.
    flower.y += flower.speed;
    // Move the flower sideways.
    flower.x += flower.drift;
    // Rotate the flower.
    flower.rotation += flower.rotationSpeed;
    // Start drawing the flower.
    push();
    // Move to its position.
    translate(flower.x, flower.y);
    // Apply rotation.
    rotate(flower.rotation);
    // Remove the outline.
    noStroke();
    // Set the petal color.
    fill(flower.color);

    // Draw five petals.
    for (let j = 0; j < 5; j++) {
      // Calculate the angle of each petal.
      let angle = TWO_PI / 5 * j;
      // Calculate the horizontal position.
      let petalX = cos(angle) * flower.size * 0.35;
      // Calculate the vertical position.
      let petalY = sin(angle) * flower.size * 0.35;
      // Draw one petal.
      ellipse(
        petalX,
        petalY,
        flower.size * 0.55
      );

    }

    // Draw the yellow flower center.
    fill("#FFD43B");
    circle(0, 0, flower.size * 0.35);

    // Finish drawing the flower.
    pop();

    // Remove flowers below the screen.
    if (flower.y > height + 30) {
      flowers.splice(i, 1);
    }
  }
}

function drawStatus() {
  // Remove the text outline.
  noStroke();
  // Set the neon green color.
  fill(STATUS_COLOR);
  // Set the text size.
  textSize(STATUS_SIZE);
  // Center the text.
  textAlign(CENTER, CENTER);
  // Use uppercase letters.
  let displayText = predictedLabel.toUpperCase();
  // Draw the text in the center.
  text(displayText, 0, STATUS_Y);
}

function windowResized() {

  // Update the canvas size.
  resizeCanvas(windowWidth, windowHeight);

}
