let vcrFont;
let mouseRadius = 160;
let mouseForce = 0.8;

// PRESS-AND-HOLD EXTRACTION
let extractionTriggered = false;
let isHolding = false;
let holdStartTime = 0;
let HOLD_DURATION = 2000; // ms (2 seconds)
let holdProgress = 0; // 0 → 1
let maxShake = 12;

// ZOOM EFFECT
let zoom = 1;
let targetZoom = 1;

let shakeAmount = 0;
let overshootZoom = 0.75;
let settleZoom = 1.4;

let butterflyScale = 0.8;
let offsetX = 0;
let offsetY = -100;
let butterflyPos;

let butterflyFrames = {
  0: [], // present
  1: [], // future phase 1
  2: [], // future phase 2
  3: []  // future phase 3
};

let frameIndex = 0;
let frameDelays = {
  0: 8,   
  1: 16,
  2: 40,
  3: 999
};

// CORE STATE VARIABLES
let timeMode = "present"; // "present" or "future"
let extractedCount = 0;  // total number of extractions

// RING PARTICLES
let ringParticles = [];

let ringCount = 25;
let ringSpacing = 90;

// UI
let cameraStartTime;
let showREC = true;
function cameraBlink(speed = 30) {
  return frameCount % speed < speed / 2;
}

let SHOW_DIALOGUE_BOX = true; // set false to disable
let SHOW_INSTRUCTIONS = true;

// VFX
let grainBuffer;
let glitchRects = [];

let glitchState = "off"; // "on" or "off"
let glitchStateStart = 0;

const GLITCH_ON_TIME = 1000;  
const GLITCH_OFF_TIME = 100; 

const dialogues = {
  0: [
    { text: "The butterfly feeds on light, air, and the quiet abundance around it.\n Things so constant they feel infinite.", duration: 5 },
    { text: "Each ring you see is not decoration,\n but energy that gathered slowly, never meant to be rushed.", duration: 5 },
    { text: "Are you ready to take what it depends on?", duration: 4 }
  ],
  1: [
    { text: "Something has been taken, though it still tries to appear whole.", duration: 4 },
    { text: "The rings tighten, smaller now, adjusting to loss.", duration: 3 }
  ],
  2: [
    { text: "What remains still struggles to stay whole.", duration: 2 },
    { text: "Movement falters... barely keep it together.", duration: 2.5 }
  ],
  3: [
    { text: "It's over."},
    { text: "This is the result YOU wanted, isn't it?"},
    { text: "Everything was FINE until you kept extracting."},
    { text: "You know what's coming, yet you leave it NO choice."},
    { text: "SYSTEM RECORDS SOURCE OF DEPLETION: USER INPUT."}
  ]
};

let currentDialogueIndex = 0;
let dialogueStartTime = 0;
let activeDialogue = "";
let dialogueFinished = false;
let lastDecayState = -1;
let lastState3DialogueIndex = -1;
let state3VisitCount = 0;
let dialoguePlayed = {
  0: false,
  1: false,
  2: false
};

function setup() {
  const w = document.documentElement.clientWidth;
  const h = document.documentElement.clientHeight;

  createCanvas(w, h);
  textFont(vcrFont);
  textAlign(CENTER, CENTER);
  grainBuffer = createGraphics(width, height);
  generateGrain();
  cameraStartTime = millis();

  ringParticles = [];

  for (let r = 0; r < ringCount; r++) {
  let count = 60 + r * 30; // inner sparse → outer dense

  for (let i = 0; i < count; i++) {
    let angle = map(i, 0, count, 0, TWO_PI);
    ringParticles.push(new RingParticle(r, angle));
  }
}
}
function windowResized() {
  const w = document.documentElement.clientWidth;
  const h = document.documentElement.clientHeight;
  resizeCanvas(w, h);
}

function preload() {
  
  
  // State 0 (present)
  butterflyFrames[0].push(loadImage("assets/state0-001.png"));
  butterflyFrames[0].push(loadImage("assets/state0-002.png"));
  butterflyFrames[0].push(loadImage("assets/state0-003.png"));
  butterflyFrames[0].push(loadImage("assets/state0-004.png"));
  butterflyFrames[0].push(loadImage("assets/state0-003.png"));
  butterflyFrames[0].push(loadImage("assets/state0-002.png"));

  // State 1
  butterflyFrames[1].push(loadImage("assets/state1-001.png"));
  butterflyFrames[1].push(loadImage("assets/state1-002.png"));
  butterflyFrames[1].push(loadImage("assets/state1-003.png"));
  butterflyFrames[1].push(loadImage("assets/state1-002.png"));

  // State 2
  butterflyFrames[2].push(loadImage("assets/state2-001.png"));
  butterflyFrames[2].push(loadImage("assets/state2-002.png"));

  // State 3
  butterflyFrames[3].push(loadImage("assets/state3-001.png"));

  vcrFont = loadFont('assets/VCR_OSD_MONO_1.001.ttf');
}

// P5 DRAW LOOP
function draw() {
  let decay = getDecayState();
  drawBackground(decay);
  
  // ---------- HOLD PROGRESS ----------
  if (isHolding) {
    let heldTime = millis() - holdStartTime;
    holdProgress = constrain(heldTime / HOLD_DURATION, 0, 1);

    if (heldTime >= HOLD_DURATION && !extractionTriggered) {
      completeExtraction();
      extractionTriggered = true;
      isHolding = false;
      holdProgress = 0;
    }
  } else {
    holdProgress = 0;
    extractionTriggered = false;
  }

  // ---------- PARTICLES ----------
  for (let p of ringParticles) {
    p.decay = decay;

    if (isHolding) {
      let forceStrength = map(holdProgress, 0, 1, 0.2, 2.5);
      p.applyExtractionForce(forceStrength);
    } else {
      p.applyMouseForce();
    }

    p.update(isHolding);
    p.draw(decay);
  }
  
  // ---------- ZOOM ----------
  let targetZoom;

  if (holdProgress > 0.9) {
    targetZoom = overshootZoom; // e.g. 1.45
  } else {
    targetZoom = 1 + holdProgress * (settleZoom - 1);
  }

  zoom = lerp(zoom, targetZoom, 0.12);

  updateDialogue(decay);
dialogueText = activeDialogue;
  // ---------- FOREGROUND ----------
  drawButterfly(decay);
  if (decay >= 2) drawGlitchRects();
  drawVignette();
  drawCameraUI(decay);
  if (decay >= 1)drawScanlines();

push();
resetMatrix();   
blendMode(MULTIPLY);
image(grainBuffer, 0, 0);
blendMode(BLEND);
pop();
}

function completeExtraction() {
  if (extractedCount >= 3) return;

  extractedCount++;
  resetAnimation();
}

// DERIVED DECAY STATE
function getDecayState() {
  if (timeMode === "present") {
    return 0;
  } else {
    return min(extractedCount, 3);
  }
}

function resetAnimation() {
  frameIndex = 0;
}

// PLACEHOLDER VISUAL
function drawButterfly(decay) {
  let frames = butterflyFrames[decay];
  if (!frames || frames.length === 0) return;

  let delay = frameDelays[decay] ?? 12;

  if (frameCount % delay === 0) {
    frameIndex = (frameIndex + 1) % frames.length;
  }

  // SAFETY CLAMP
  frameIndex = frameIndex % frames.length;

  let img = frames[frameIndex];
  if (!butterflyPos) {
    butterflyPos = createVector(
      width / 2 + offsetX,
      height / 2 + offsetY
    );
  }
  // SHAKE
  let shakeStrength = holdProgress * maxShake;

let shakeX = random(-shakeStrength, shakeStrength);
let shakeY = random(-shakeStrength, shakeStrength);

if (!butterflyPos) {
  butterflyPos = createVector(
    width / 2 + offsetX,
    height / 2 + offsetY
  );
}

butterflyPos.x = lerp(
  butterflyPos.x,
  width / 2 + offsetX + shakeX,
  0.2
);

butterflyPos.y = lerp(
  butterflyPos.y,
  height / 2 + offsetY + shakeY,
  0.2
);

  push();
  translate(width / 2 + offsetX + shakeX, height / 2 + offsetY + shakeY);
  scale(zoom * butterflyScale);
  imageMode(CENTER);
  image(img, 0, 0);
  pop();
}
// VIGNETTE
function drawVignette() {
  if (holdProgress <= 0) return;

  push();

  
  let steps = 20;
  let maxAlpha = 180 * holdProgress;

  noFill();

  for (let i = 0; i < steps; i++) {
    let alpha = map(i, 0, steps, 0, maxAlpha);
    stroke(40, alpha );
    strokeWeight(61);
    ellipse(
      width / 2,
      height / 2,
      width + i * 25,
      height + i * 25
    );
  }

  pop();
}

// INPUT HANDLING
function keyPressed() {
  if (key === "T" || key === "t") toggleTime();
  if ((key === "E" || key === "e") && timeMode === "present" && !isHolding) {
    isHolding = true;
    holdStartTime = millis();
  }
}
function keyReleased() {
  if (key === "E" || key === "e") {
    isHolding = false;
  }
}
// SYSTEM LOGIC
function toggleTime() {
  timeMode = timeMode === "present" ? "future" : "present";
  showREC = timeMode === "present";
  resetAnimation();
}

function extract() {
  if (extractedCount >= 3) return;
  extractedCount++;
  resetAnimation();
}


class RingParticle {
  constructor(ringIndex, angle) {
    // this.decay = 0;
    this.ringIndex = ringIndex;
    this.angle = angle;
    this.radiusOffset = 0;

    this.baseRadius = ringIndex * ringSpacing + 80;

    this.pos = this.getHomePosition();
    this.vel = createVector(0, 0);

    this.size = random(2, 6);
    this.life = 255;
    this.decayResistance = map(this.ringIndex, 0, ringCount, 0.2, 1.4);

  }

  getHomePosition() {
  let rupture = this.decay >= 2 ? 0.4 : 0;

  let corruptedAngle =
    this.angle +
    noise(
      this.ringIndex,
      this.angle * 3,
      frameCount * 0.002
    ) * rupture;

  let damagedRadius = this.baseRadius + this.radiusOffset;

  return createVector(
    width / 2 + cos(corruptedAngle) * damagedRadius,
    height / 2 + sin(corruptedAngle) * damagedRadius
  );
}

  update(isExtracting = false) {
  // Return force only BEFORE state 3
if (!isExtracting && this.decay < 3) {
  let home = this.getHomePosition();
  let toHome = p5.Vector.sub(home, this.pos);
  toHome.mult(0.01);
  this.vel.add(toHome);
}
  this.vel.mult(0.92);
  this.pos.add(this.vel);
}
  applyForce(force) {
    this.vel.add(force);
  }

  draw(decay) {
    noStroke();

    // Color logic
    if (decay === 0) fill(23, 23, 83);
    else if (decay === 1) fill(255, 155, 12, 100);
    else if (decay === 2) fill(247, 8, 4, 100);
    else fill(201, 189, 177, 100);
    /*else {
  fill(160, 150, 140, 45);
  this.size *= 0.998;
}*/

    ellipse(this.pos.x, this.pos.y, this.size);
  }
  applyMouseForce() {
  let d = dist(this.pos.x, this.pos.y, mouseX, mouseY);

  if (d < mouseRadius) {
    let force = p5.Vector.sub(this.pos, createVector(mouseX, mouseY));
    force.normalize();
    force.mult((1 - d / mouseRadius) * mouseForce);
    this.vel.add(force);
  }
}
applyExtractionForce(strength) {
  let center = createVector(width / 2, height / 2);
  let dir = p5.Vector.sub(center, this.pos);
  let d = dir.mag();

  dir.normalize();
  dir.mult(strength);
  dir.mult(constrain(d / 300, 0.2, 1));

  this.vel.add(dir);

  // DAMAGE
    this.radiusOffset -= strength * 0.6;
this.radiusOffset = max(this.radiusOffset, -this.baseRadius * 1.2);
  this.life -= strength * 2.5 * this.decayResistance;
  this.size *= 0.998;
}
}
// BACKGROUND COLOR CHANGE
function drawBackground(decay) {
  if (timeMode === "present") {
    background(235);
  } else {
    if (decay === 0) background(220, 230, 220);
    else if (decay === 1) background(69);
    else if (decay === 2) background(34);
    else background(20);
  }
}

// CAMERA
function getCameraTime() {
  let elapsed = millis() - cameraStartTime;
  let seconds = floor(elapsed / 1000) % 60;
  let minutes = floor(elapsed / 60000) % 60;

  return nf(minutes, 2) + ":" + nf(seconds, 2);
}

// TEXT OUTLINE
function drawOutlinedText(txt, x, y, size = 20, col = color(255)) {
  textSize(size);
  textStyle(BOLD);

  stroke(0);
  strokeWeight(2);
  fill(col);
  text(txt, x, y);

  noStroke();
  fill(col);
  text(txt, x, y);
}

function drawCameraUI(decay) {
  push();
  resetMatrix(); // ignores zoom/shake

  let margin = 24;
let isArchive = decay === 3;

let textCol = isArchive
  ? color(234, 25, 39)   // muted red
  : color(255);
  let jitter = decay === 3 ? random(-1.5, 1.5) : 0;
  // ---------- TOP LEFT ----------
textAlign(LEFT, TOP);

let blinkREC = cameraBlink(60);

if (showREC) {
  drawOutlinedText("REC", margin, margin, 60);

  // Blinking red dot
  if (blinkREC) {
    fill(235, 35, 40);
    noStroke();
    ellipse(margin + 125, margin + 28, 20);
  }

} else {
  drawOutlinedText("PLAY", margin, margin, 60);

  // Blinking play icon
  if (cameraBlink(80)) {
    drawPlayIcon(
      margin + 150,
      margin + 25,
      20
    );
  }
}


  // ---------- TOP RIGHT ----------
  textAlign(RIGHT, TOP);
  let year = timeMode === "present" ? "JAN 08 1989" : "--/--/--";
  let timeStr = getCameraTime();

  drawOutlinedText(
    `${year}  ${timeStr}`,
    width - margin,
    margin,
    28
  );

  // ---------- BOTTOM LEFT ----------
  textAlign(LEFT, BOTTOM);
  let modeLabel =
    decay === 0 ? "NORMAL" :
    decay === 1 ? "RECORDED" :
    decay === 2 ? "DISTORTED" :
    "ARCHIVED";

  // Draw "MODE: " in white
  drawOutlinedText(
    "MODE: ",
    margin,
    height - margin, 28
  );

  // Draw modeLabel in appropriate color
  let modeColor = (modeLabel === "ARCHIVED") ? color(234, 25, 39) : color(255);
  textSize(28);
  textStyle(BOLD);
  let modePrefixWidth = textWidth("MODE: ");
  drawOutlinedText(
    modeLabel,
    margin + modePrefixWidth,
    height - margin, 28,
    modeColor
  );

  // ---------- DIALOGUE ----------
  if (SHOW_DIALOGUE_BOX && dialogueText !== "") {
    drawDialogueBox(
      width / 2,
      height - margin - 8,
      dialogueText,
      textCol,
      jitter
    );
  }

  // ---------- INSTRUCTIONS ----------
  if (!isHolding && decay < 3 && SHOW_INSTRUCTIONS) {
    textAlign(CENTER, TOP);
    drawOutlinedText(
      "HOLD E TO EXTRACT, PRESS T TO TOGGLE TIME",
      width / 2 + jitter,
      height - margin + jitter,
      14, textCol
    );
  }

  pop();
}

function drawPlayIcon(x, y, size) {
  push();
  stroke(20);
  strokeWeight(1);
  fill(255);

  // Triangle pointing right
  triangle(
    x, y - size / 1.2,
    x, y + size / 1.2,
    x + size, y
  );

  pop();
}

function drawDialogueBox(cx, y, textContent, textCol = color(255), jitter = 0) {
  if (!SHOW_DIALOGUE_BOX || !textContent) return;

  let padding = 4;
  let boxWidth = min(width * 0.75, 740);

  textSize(16);
  textStyle(NORMAL);
  let textHeight = textAscent() * 5;

  let boxHeight = textHeight + padding * 2;

  push();
  rectMode(CENTER);

  // Background
  fill(0, 180);
  noStroke();
  rect(cx, y - boxHeight / 2, boxWidth, boxHeight, 8);

  // Border
  stroke(255, 80);
  noFill();
  rect(cx, y - boxHeight / 2, boxWidth, boxHeight, 8);

  // Text
  fill(textCol);
  noStroke();
  textAlign(CENTER, CENTER);
  text(textContent, cx + jitter, y - boxHeight / 2 + jitter);

  pop();
}
function updateDialogue(decay) {
  let previousDecay = lastDecayState;
  lastDecayState = decay;

 // ---------- STATE 3 (ARCHIVE) ----------
  if (decay === 3) {
    if (previousDecay !== 3) {
      state3VisitCount++;

      let lines = dialogues[3];
      if (!lines || lines.length === 0) return;

      let idx = (state3VisitCount - 1) % lines.length;
      activeDialogue = lines[idx].text;
    }
    return;
  }

    // ---------- STATES 0–2 ----------
  if (dialoguePlayed[decay]) {
    activeDialogue = "";
    return;
  }

  if (previousDecay !== decay) {
    currentDialogueIndex = 0;
    dialogueFinished = false;
    dialogueStartTime = millis();
    activeDialogue = dialogues[decay]?.[0]?.text || "";
  }

  if (dialogueFinished) return;

  let lines = dialogues[decay];
  if (!lines) return;

  let current = lines[currentDialogueIndex];
  let elapsed = (millis() - dialogueStartTime) / 1000;

  if (elapsed > current.duration) {
    currentDialogueIndex++;

    if (currentDialogueIndex >= lines.length) {
      dialogueFinished = true;
      dialoguePlayed[decay] = true;
      activeDialogue = "";
      return;
    }

    activeDialogue = lines[currentDialogueIndex].text;
    dialogueStartTime = millis();
  }
}


// GRAIN
function generateGrain() {
  grainBuffer.loadPixels();

  for (let i = 0; i < grainBuffer.pixels.length; i += 4) {
    let v = random(0, 255);
    grainBuffer.pixels[i] = v;
    grainBuffer.pixels[i + 1] = v;
    grainBuffer.pixels[i + 2] = v;
    grainBuffer.pixels[i + 3] = 80;
  }

  grainBuffer.updatePixels();
}

// GLITCH BOXES
function generateGlitches() {
  glitchRects = [];

  let count = floor(random(2, 4));

  for (let i = 0; i < count; i++) {
    let isWide = random() < 0.5; // 50/50 chance

    let w, h;

    if (isWide) {
      w = random(240, 320);
      h = random(100, 180);
    } else {
      w = random(100, 150);
      h = random(120, 260);
    }

    let x = random(0, width - w);
    let y = random(0, height - h);

    glitchRects.push({ x, y, w, h });
  }
}

function drawGlitchRects() {
  let now = millis();

  // ---------- STATE MACHINE ----------
  if (glitchState === "off") {
    if (now - glitchStateStart > GLITCH_OFF_TIME) {
      generateGlitches();
      glitchState = "on";
      glitchStateStart = now;
    }
    return; // nothing drawn while off
  }

  if (glitchState === "on") {
    if (now - glitchStateStart > GLITCH_ON_TIME) {
      glitchState = "off";
      glitchStateStart = now;
      return;
    }
  }

  // ---------- DRAW GLITCHES ----------
  push();
  blendMode(DIFFERENCE);
  noStroke();
  fill(255);

  for (let g of glitchRects) {
    rect(g.x, g.y, g.w, g.h);
  }

  blendMode(BLEND);
  pop();
}

function drawScanlines() {
  push();
  resetMatrix();
  noStroke();
  fill(255, 10);

  let spacing = 15;

  for (let y = 0; y < height; y += spacing) {
    rect(0, y, width, 1);
  }

  pop();
}
