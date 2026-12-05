const court = document.querySelector('#court');
const courtArea = court.parentElement;
const ctx = court.getContext('2d');
const { width, height } = court;
const overlay = document.querySelector('#overlay');
const message = document.querySelector('#message');
const play = document.querySelector('#play');
const status = document.querySelector('#status');
const playerScore = document.querySelector('#player-score');
const cpuScore = document.querySelector('#cpu-score');

const winningScore = 7;
const paddleHeight = 88;
const paddleWidth = 12;
const radius = 7;
const player = { x: 24, y: 0, score: 0 };
const cpu = { x: width - 24 - paddleWidth, y: 0, score: 0 };
const ball = { x: 0, y: 0, vx: 0, vy: 0 };
const keys = new Set();
const movementKeys = new Set(['w', 's', 'arrowup', 'arrowdown']);
let phase = 'ready';
let serveIn = 0;
let lastFrame = 0;
let frameId;
let pointer = null;
let tappedPhase = null;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const paddleY = (y) => clamp(y, 0, height - paddleHeight);

function resetServe(direction) {
  player.y = cpu.y = (height - paddleHeight) / 2;
  ball.x = width / 2;
  ball.y = height / 2;
  ball.vx = 330 * direction;
  ball.vy = (135 + Math.random() * 75) * (Math.random() < .5 ? -1 : 1);
  serveIn = .7;
}

function updateScore() {
  playerScore.textContent = player.score;
  cpuScore.textContent = cpu.score;
}

function showOverlay(nextPhase, text, action) {
  phase = nextPhase;
  cancelAnimationFrame(frameId);
  keys.clear();
  pointer = null;
  tappedPhase = null;
  message.textContent = text;
  play.textContent = action;
  overlay.hidden = false;
  play.focus({ preventScroll: true });
}

function awardPoint(winner, direction) {
  winner.score += 1;
  updateScore();
  const score = `You ${player.score}, CPU ${cpu.score}.`;
  if (winner.score === winningScore) {
    const result = winner === player ? 'You win!' : 'CPU wins!';
    showOverlay('finished', result, 'Play again');
    status.textContent = `${result} ${score}`;
  } else {
    status.textContent = score;
    resetServe(direction);
  }
}

function start() {
  if (phase === 'playing') return;
  if (phase !== 'paused') {
    player.score = cpu.score = 0;
    updateScore();
    resetServe(Math.random() < .5 ? -1 : 1);
    status.textContent = 'Match started.';
  } else {
    status.textContent = 'Match resumed.';
  }
  phase = 'playing';
  overlay.hidden = true;
  court.focus({ preventScroll: true });
  lastFrame = performance.now();
  frameId = requestAnimationFrame(frame);
}

function pauseMatch() {
  if (phase !== 'playing') return;
  showOverlay('paused', 'Paused', 'Resume match');
  status.textContent = 'Match paused.';
}

function bounce(paddle, direction) {
  const offset = clamp((ball.y - paddle.y - paddleHeight / 2) / (paddleHeight / 2), -1, 1);
  const angle = offset * Math.PI / 3;
  const speed = Math.min(780, Math.hypot(ball.vx, ball.vy) * 1.08);
  ball.vx = Math.cos(angle) * speed * direction;
  ball.vy = Math.sin(angle) * speed;
}

function update(dt) {
  const up = Number(keys.has('w') || keys.has('arrowup'));
  const down = Number(keys.has('s') || keys.has('arrowdown'));
  player.y = paddleY(player.y + (down - up) * 510 * dt);

  if (serveIn > 0) {
    serveIn -= dt;
    return;
  }

  const target = ball.vx > 0 ? ball.y - paddleHeight / 2 : (height - paddleHeight) / 2;
  cpu.y = paddleY(cpu.y + clamp(target - cpu.y, -235 * dt, 235 * dt));

  const previousX = ball.x;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.y < radius || ball.y > height - radius) {
    const wall = clamp(ball.y, radius, height - radius);
    ball.y = 2 * wall - ball.y;
    ball.vy *= -1;
  }

  const movingLeft = ball.vx < 0;
  const paddle = movingLeft ? player : cpu;
  const face = movingLeft ? paddle.x + paddleWidth + radius : paddle.x - radius;
  const crossedFace = movingLeft
    ? previousX >= face && ball.x <= face
    : previousX <= face && ball.x >= face;
  if (crossedFace && ball.y + radius >= paddle.y && ball.y - radius <= paddle.y + paddleHeight) {
    ball.x = face;
    bounce(paddle, movingLeft ? 1 : -1);
  }

  if (ball.x < -radius) awardPoint(cpu, -1);
  else if (ball.x > width + radius) awardPoint(player, 1);
}

function draw() {
  ctx.fillStyle = '#171d16';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#454f42';
  for (let y = 12; y < height; y += 24) ctx.fillRect(width / 2 - 1, y, 2, 12);
  ctx.fillStyle = '#c7fa73';
  ctx.fillRect(player.x, player.y, paddleWidth, paddleHeight);
  ctx.fillStyle = '#eef4e9';
  ctx.fillRect(cpu.x, cpu.y, paddleWidth, paddleHeight);
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function frame(timestamp) {
  if (phase !== 'playing') return;
  update(clamp((timestamp - lastFrame) / 1000, 0, .025));
  lastFrame = timestamp;
  draw();
  if (phase === 'playing') frameId = requestAnimationFrame(frame);
}

function movePointer(event) {
  if (event.pointerId !== pointer?.id) return;
  if (!pointer.dragging) {
    if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < 8) return;
    pointer.dragging = true;
  }
  if (phase !== 'playing') return;
  const bounds = court.getBoundingClientRect();
  player.y = paddleY((event.clientY - bounds.top) * height / bounds.height - paddleHeight / 2);
}

play.addEventListener('click', start);
window.addEventListener('blur', pauseMatch);
window.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.code === 'Space') {
    if (event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    if (event.repeat) return;
    if (phase === 'playing') pauseMatch();
    else start();
  } else if (phase === 'playing' && movementKeys.has(event.key.toLowerCase())) {
    event.preventDefault();
    keys.add(event.key.toLowerCase());
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
courtArea.addEventListener('pointerdown', (event) => {
  tappedPhase = null;
  const isTouch = event.pointerType === 'touch';
  const canUseCourt = phase === 'playing' || (phase === 'paused' && isTouch);
  if (!canUseCourt || event.target === play || pointer !== null || event.button !== 0) return;
  pointer = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    dragging: !isTouch,
  };
  courtArea.setPointerCapture(pointer.id);
  if (pointer.dragging) movePointer(event);
});
courtArea.addEventListener('pointermove', movePointer);
courtArea.addEventListener('pointerup', (event) => {
  if (event.pointerId !== pointer?.id) return;
  movePointer(event);
  if (!pointer.dragging) tappedPhase = phase;
  pointer = null;
});
courtArea.addEventListener('click', (event) => {
  if (event.detail === 0 || tappedPhase !== phase) return;
  tappedPhase = null;
  event.stopPropagation();
  if (phase === 'paused') start();
  else pauseMatch();
}, { capture: true });
courtArea.addEventListener('lostpointercapture', (event) => {
  if (event.pointerId === pointer?.id) pointer = null;
});

resetServe(1);
draw();
