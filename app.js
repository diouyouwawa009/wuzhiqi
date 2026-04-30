const SIZE = 15;
const EMPTY = 0;
const BLACK = 1;
const WHITE = 2;
const DIRECTIONS = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];

const canvas = document.querySelector("#board");
const ctx = canvas.getContext("2d");
const statusEl = document.querySelector("#status");
const blackScoreEl = document.querySelector("#blackScore");
const whiteScoreEl = document.querySelector("#whiteScore");
const moveCountEl = document.querySelector("#moveCount");
const historyEl = document.querySelector("#history");
const undoBtn = document.querySelector("#undoBtn");
const restartBtn = document.querySelector("#restartBtn");
const hintBtn = document.querySelector("#hintBtn");
const difficultyEl = document.querySelector("#difficulty");
const toastEl = document.querySelector("#toast");
const resultModalEl = document.querySelector("#resultModal");
const modalCardEl = resultModalEl.querySelector(".modal-card");
const fireworksEl = document.querySelector("#fireworks");
const resultKickerEl = document.querySelector("#resultKicker");
const resultTitleEl = document.querySelector("#resultTitle");
const resultMessageEl = document.querySelector("#resultMessage");
const closeResultBtn = document.querySelector("#closeResultBtn");
const newRoundBtn = document.querySelector("#newRoundBtn");
const modeButtons = [...document.querySelectorAll("[data-mode]")];

const state = {
  board: makeBoard(),
  moves: [],
  current: BLACK,
  winner: EMPTY,
  winLine: [],
  hover: null,
  hint: null,
  mode: "ai",
  scores: { black: 0, white: 0 },
  animations: new Map(),
  aiThinking: false,
};

let metrics = getMetrics();
let toastTimer = 0;

function makeBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY));
}

function getMetrics() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const visualSize = Math.max(1, Math.round(rect.width));
  const pixelSize = Math.round(visualSize * dpr);

  if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
    canvas.width = pixelSize;
    canvas.height = pixelSize;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const padding = visualSize * 0.065;
  return {
    visualSize,
    padding,
    cell: (visualSize - padding * 2) / (SIZE - 1),
  };
}

function draw() {
  metrics = getMetrics();
  const { visualSize, padding, cell } = metrics;
  ctx.clearRect(0, 0, visualSize, visualSize);
  drawBoardSurface(visualSize);
  drawGrid(padding, cell);
  drawHint(padding, cell);
  drawHover(padding, cell);
  drawPieces(padding, cell);
  drawWinLine(padding, cell);
}

function drawBoardSurface(size) {
  const wood = ctx.createLinearGradient(0, 0, size, size);
  wood.addColorStop(0, "#e6b66d");
  wood.addColorStop(0.45, "#f7d18d");
  wood.addColorStop(1, "#c78947");
  ctx.fillStyle = wood;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.globalAlpha = 0.12;
  for (let i = 0; i < 32; i += 1) {
    const y = (i / 31) * size + Math.sin(i * 1.7) * 7;
    ctx.beginPath();
    ctx.moveTo(-20, y);
    for (let x = 0; x <= size + 20; x += 36) {
      ctx.lineTo(x, y + Math.sin(x * 0.018 + i) * 7);
    }
    ctx.strokeStyle = i % 3 === 0 ? "#74481f" : "#fff1ce";
    ctx.lineWidth = i % 3 === 0 ? 1.4 : 0.8;
    ctx.stroke();
  }
  ctx.restore();
}

function drawGrid(padding, cell) {
  ctx.save();
  ctx.strokeStyle = "rgba(56, 34, 15, 0.7)";
  ctx.lineWidth = 1;
  ctx.lineCap = "square";

  for (let i = 0; i < SIZE; i += 1) {
    const p = padding + i * cell;
    ctx.beginPath();
    ctx.moveTo(padding, p);
    ctx.lineTo(padding + cell * (SIZE - 1), p);
    ctx.moveTo(p, padding);
    ctx.lineTo(p, padding + cell * (SIZE - 1));
    ctx.stroke();
  }

  const starPoints = [
    [3, 3],
    [11, 3],
    [7, 7],
    [3, 11],
    [11, 11],
  ];
  ctx.fillStyle = "rgba(56, 34, 15, 0.82)";
  for (const [x, y] of starPoints) {
    ctx.beginPath();
    ctx.arc(padding + x * cell, padding + y * cell, Math.max(3, cell * 0.08), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPieces(padding, cell) {
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const piece = state.board[y][x];
      if (piece === EMPTY) continue;
      const key = `${x},${y}`;
      const started = state.animations.get(key);
      const progress = started ? Math.min(1, (performance.now() - started) / 180) : 1;
      drawPiece(x, y, piece, padding, cell, easeOutBack(progress));
      if (progress < 1) requestAnimationFrame(draw);
      else state.animations.delete(key);
    }
  }

  const last = state.moves.at(-1);
  if (last) drawLastMarker(last.x, last.y, padding, cell);
}

function drawPiece(x, y, color, padding, cell, scale = 1) {
  const cx = padding + x * cell;
  const cy = padding + y * cell;
  const radius = cell * 0.38 * scale;
  if (radius <= 0) return;

  ctx.save();
  ctx.shadowColor = "rgba(18, 16, 14, 0.28)";
  ctx.shadowBlur = cell * 0.14;
  ctx.shadowOffsetY = cell * 0.08;

  const gradient = ctx.createRadialGradient(
    cx - radius * 0.34,
    cy - radius * 0.42,
    radius * 0.12,
    cx,
    cy,
    radius,
  );
  if (color === BLACK) {
    gradient.addColorStop(0, "#7b818a");
    gradient.addColorStop(0.2, "#34363c");
    gradient.addColorStop(1, "#07080a");
  } else {
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(0.48, "#eeeae0");
    gradient.addColorStop(1, "#b9b5ad");
  }

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = "transparent";
  ctx.strokeStyle = color === BLACK ? "rgba(255,255,255,0.08)" : "rgba(92, 82, 70, 0.2)";
  ctx.lineWidth = Math.max(1, cell * 0.025);
  ctx.stroke();
  ctx.restore();
}

function drawLastMarker(x, y, padding, cell) {
  const cx = padding + x * cell;
  const cy = padding + y * cell;
  ctx.save();
  ctx.strokeStyle = "rgba(198, 58, 45, 0.88)";
  ctx.lineWidth = Math.max(2, cell * 0.045);
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 0.13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawHover(padding, cell) {
  if (!state.hover || state.winner || state.aiThinking) return;
  const { x, y } = state.hover;
  if (!inside(x, y) || state.board[y][x] !== EMPTY) return;

  ctx.save();
  ctx.globalAlpha = 0.44;
  drawPiece(x, y, state.current, padding, cell, 0.82);
  ctx.restore();
}

function drawHint(padding, cell) {
  if (!state.hint || state.winner) return;
  const { x, y } = state.hint;
  const cx = padding + x * cell;
  const cy = padding + y * cell;

  ctx.save();
  ctx.strokeStyle = "rgba(31, 138, 112, 0.95)";
  ctx.fillStyle = "rgba(31, 138, 112, 0.18)";
  ctx.lineWidth = Math.max(2, cell * 0.045);
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawWinLine(padding, cell) {
  if (state.winLine.length < 2) return;
  const first = state.winLine[0];
  const last = state.winLine[state.winLine.length - 1];
  const start = {
    x: padding + first.x * cell,
    y: padding + first.y * cell,
  };
  const end = {
    x: padding + last.x * cell,
    y: padding + last.y * cell,
  };

  ctx.save();
  ctx.strokeStyle = "rgba(182, 45, 36, 0.88)";
  ctx.lineWidth = Math.max(4, cell * 0.08);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
  ctx.restore();
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function eventToCell(event) {
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const col = Math.round((x - metrics.padding) / metrics.cell);
  const row = Math.round((y - metrics.padding) / metrics.cell);
  const px = metrics.padding + col * metrics.cell;
  const py = metrics.padding + row * metrics.cell;
  const distance = Math.hypot(x - px, y - py);

  if (!inside(col, row) || distance > metrics.cell * 0.46) return null;
  return { x: col, y: row };
}

function inside(x, y) {
  return x >= 0 && y >= 0 && x < SIZE && y < SIZE;
}

function placeMove(x, y, color = state.current, source = "player") {
  if (!inside(x, y) || state.board[y][x] !== EMPTY || state.winner || state.aiThinking && source === "player") {
    return false;
  }

  state.board[y][x] = color;
  state.moves.push({ x, y, color });
  state.animations.set(`${x},${y}`, performance.now());
  state.hint = null;

  const result = getWinLine(x, y, color);
  if (result) {
    state.winner = color;
    state.winLine = result;
    state.scores[color === BLACK ? "black" : "white"] += 1;
    updateUi();
    draw();
    showResultModal(color, source);
    return true;
  }

  if (state.moves.length === SIZE * SIZE) {
    state.winner = 3;
    updateUi();
    draw();
    showResultModal(3, source);
    return true;
  }

  state.current = opposite(color);
  updateUi();
  draw();

  if (state.mode === "ai" && state.current === WHITE && source === "player") {
    queueAiMove();
  }
  return true;
}

function getWinLine(x, y, color) {
  for (const [dx, dy] of DIRECTIONS) {
    const line = [{ x, y }];
    for (const direction of [-1, 1]) {
      let nx = x + dx * direction;
      let ny = y + dy * direction;
      while (inside(nx, ny) && state.board[ny][nx] === color) {
        if (direction === -1) line.unshift({ x: nx, y: ny });
        else line.push({ x: nx, y: ny });
        nx += dx * direction;
        ny += dy * direction;
      }
    }
    if (line.length >= 5) return line;
  }
  return null;
}

function opposite(color) {
  return color === BLACK ? WHITE : BLACK;
}

function colorName(color) {
  if (color === BLACK) return "黑棋";
  if (color === WHITE) return "白棋";
  return "双方";
}

function updateUi() {
  const statusDot = state.winner ? "win" : state.current === BLACK ? "black" : "white";
  const statusText = getStatusText();
  statusEl.innerHTML = `<span class="turn-dot ${statusDot}"></span><span>${statusText}</span>`;
  blackScoreEl.textContent = state.scores.black;
  whiteScoreEl.textContent = state.scores.white;
  moveCountEl.textContent = state.moves.length;
  undoBtn.disabled = state.moves.length === 0 || state.aiThinking;

  historyEl.innerHTML = state.moves
    .slice(-18)
    .map((move) => `<li>${colorName(move.color)} ${toCoord(move.x, move.y)}</li>`)
    .join("");
  historyEl.scrollTop = historyEl.scrollHeight;
}

function getStatusText() {
  if (state.winner === BLACK || state.winner === WHITE) return `${colorName(state.winner)}连成五子`;
  if (state.winner === 3) return "平局";
  if (state.aiThinking) return "白棋思考中";
  return `${colorName(state.current)}落子`;
}

function toCoord(x, y) {
  return `${String.fromCharCode(65 + x)}${y + 1}`;
}

function queueAiMove() {
  state.aiThinking = true;
  updateUi();
  window.setTimeout(() => {
    const move = findBestMove(WHITE);
    state.aiThinking = false;
    if (move) placeMove(move.x, move.y, WHITE, "ai");
    updateUi();
  }, 320);
}

function findBestMove(color) {
  const empties = getCandidateCells();
  if (empties.length === 0) return null;

  const depth = difficultyEl.value === "hard" ? 2 : 1;
  let best = empties[0];
  let bestScore = -Infinity;

  for (const cell of empties) {
    const score = scoreMove(cell.x, cell.y, color, depth);
    if (score > bestScore || (score === bestScore && Math.random() > 0.72)) {
      bestScore = score;
      best = cell;
    }
  }
  return best;
}

function getCandidateCells() {
  if (state.moves.length === 0) return [{ x: 7, y: 7 }];

  const radius = difficultyEl.value === "easy" ? 1 : 2;
  const cells = new Map();
  for (const move of state.moves) {
    for (let y = move.y - radius; y <= move.y + radius; y += 1) {
      for (let x = move.x - radius; x <= move.x + radius; x += 1) {
        if (!inside(x, y) || state.board[y][x] !== EMPTY) continue;
        cells.set(`${x},${y}`, { x, y });
      }
    }
  }
  return [...cells.values()].sort((a, b) => centerWeight(b.x, b.y) - centerWeight(a.x, a.y));
}

function scoreMove(x, y, color, depth) {
  state.board[y][x] = color;
  const ownLine = getLinePotential(x, y, color);
  const ownWin = getWinLine(x, y, color);
  state.board[y][x] = EMPTY;
  if (ownWin) return 1_000_000 + centerWeight(x, y);

  const rival = opposite(color);
  state.board[y][x] = rival;
  const blockLine = getLinePotential(x, y, rival);
  const blockWin = getWinLine(x, y, rival);
  state.board[y][x] = EMPTY;
  if (blockWin) return 900_000 + centerWeight(x, y);

  let score = ownLine * 1.16 + blockLine * 1.05 + centerWeight(x, y);

  if (depth > 1) {
    state.board[y][x] = color;
    const nextThreats = getCandidateCells()
      .slice(0, 18)
      .map((cell) => {
        state.board[cell.y][cell.x] = rival;
        const value = getLinePotential(cell.x, cell.y, rival);
        state.board[cell.y][cell.x] = EMPTY;
        return value;
      });
    state.board[y][x] = EMPTY;
    score -= Math.max(0, ...nextThreats) * 0.24;
  }

  if (difficultyEl.value === "easy") score += Math.random() * 36;
  return score;
}

function getLinePotential(x, y, color) {
  let total = 0;
  for (const [dx, dy] of DIRECTIONS) {
    let count = 1;
    let openEnds = 0;
    let gapBonus = 0;

    for (const direction of [-1, 1]) {
      let nx = x + dx * direction;
      let ny = y + dy * direction;
      let seenGap = false;
      while (inside(nx, ny)) {
        const cell = state.board[ny][nx];
        if (cell === color) {
          count += seenGap ? 0.45 : 1;
        } else if (cell === EMPTY && !seenGap) {
          openEnds += 1;
          seenGap = true;
          gapBonus += 0.18;
        } else {
          break;
        }
        nx += dx * direction;
        ny += dy * direction;
      }
    }

    if (count >= 5) total += 120000;
    else if (count >= 4 && openEnds > 0) total += openEnds === 2 ? 52000 : 23000;
    else if (count >= 3 && openEnds > 0) total += openEnds === 2 ? 7600 : 2300;
    else if (count >= 2 && openEnds > 0) total += openEnds === 2 ? 850 : 260;
    else total += 28 * openEnds;
    total += gapBonus * 600;
  }
  return total;
}

function centerWeight(x, y) {
  return 22 - Math.hypot(x - 7, y - 7) * 2.2;
}

function undoMove() {
  if (state.moves.length === 0 || state.aiThinking) return;
  const undoCount = state.mode === "ai" && state.moves.at(-1)?.color === WHITE ? 2 : 1;

  for (let i = 0; i < undoCount; i += 1) {
    const move = state.moves.pop();
    if (!move) break;
    state.board[move.y][move.x] = EMPTY;
  }

  state.winner = EMPTY;
  state.winLine = [];
  state.current = state.moves.length === 0 ? BLACK : opposite(state.moves.at(-1).color);
  if (state.mode === "ai" && state.current === WHITE) state.current = BLACK;
  state.hint = null;
  updateUi();
  draw();
}

function restart(keepScore = true) {
  closeResultModal();
  state.board = makeBoard();
  state.moves = [];
  state.current = BLACK;
  state.winner = EMPTY;
  state.winLine = [];
  state.hover = null;
  state.hint = null;
  state.aiThinking = false;
  state.animations.clear();
  if (!keepScore) state.scores = { black: 0, white: 0 };
  updateUi();
  draw();
}

function showHint() {
  if (state.winner || state.aiThinking) return;
  const move = findBestMove(state.current);
  if (!move) return;
  state.hint = move;
  showToast(`建议落在 ${toCoord(move.x, move.y)}`);
  draw();
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.classList.add("show");
  toastTimer = window.setTimeout(() => toastEl.classList.remove("show"), 1800);
}

function showResultModal(winner, source) {
  const robotWon = state.mode === "ai" && winner === WHITE && source === "ai";
  const playerWon = winner === BLACK || state.mode === "local";
  const isDraw = winner === 3;

  modalCardEl.classList.toggle("encourage", robotWon || isDraw);
  fireworksEl.innerHTML = playerWon && !robotWon ? makeFireworks() : "";

  if (robotWon) {
    resultKickerEl.textContent = "本局结束";
    resultTitleEl.textContent = "差一点就赢了";
    resultMessageEl.textContent = "白棋抓住了机会。你的布局已经很接近，下一局试试先卡住对方的四连。";
  } else if (isDraw) {
    resultKickerEl.textContent = "势均力敌";
    resultTitleEl.textContent = "平局";
    resultMessageEl.textContent = "棋盘已经填满，双方都没有给对手机会。";
  } else {
    resultKickerEl.textContent = "漂亮";
    resultTitleEl.textContent = `${colorName(winner)}获胜`;
    resultMessageEl.textContent = state.mode === "ai" ? "你连成五子，烟花已经准备好了。" : "五子连珠，胜负已定。";
  }

  resultModalEl.hidden = false;
  closeResultBtn.focus({ preventScroll: true });
}

function makeFireworks() {
  const colors = ["#b64237", "#c88d34", "#1f8a70", "#3266bf", "#d75d57"];
  const points = [
    [20, 24],
    [50, 16],
    [76, 28],
    [30, 54],
    [66, 58],
    [48, 40],
  ];

  return points
    .map(([x, y], index) => {
      const color = colors[index % colors.length];
      const delay = `${index * 120}ms`;
      return `<span class="firework" style="--x:${x}%;--y:${y}%;--c:${color};--delay:${delay}"></span>`;
    })
    .join("");
}

function closeResultModal() {
  resultModalEl.hidden = true;
  fireworksEl.innerHTML = "";
}

canvas.addEventListener("pointermove", (event) => {
  state.hover = eventToCell(event);
  draw();
});

canvas.addEventListener("pointerleave", () => {
  state.hover = null;
  draw();
});

canvas.addEventListener("pointerdown", (event) => {
  const cell = eventToCell(event);
  if (!cell) return;
  if (state.mode === "ai" && state.current === WHITE) return;
  if (!placeMove(cell.x, cell.y)) showToast("这里不能落子");
});

undoBtn.addEventListener("click", undoMove);
restartBtn.addEventListener("click", () => restart(true));
hintBtn.addEventListener("click", showHint);
closeResultBtn.addEventListener("click", closeResultModal);
newRoundBtn.addEventListener("click", () => restart(true));

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const nextMode = button.dataset.mode;
    if (nextMode === state.mode) return;
    state.mode = nextMode;
    modeButtons.forEach((item) => {
      const active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    difficultyEl.disabled = state.mode !== "ai";
    restart(true);
    showToast(state.mode === "ai" ? "已切换到人机模式" : "已切换到双人模式");
  });
});

difficultyEl.addEventListener("change", () => {
  showToast(`难度：${difficultyEl.selectedOptions[0].textContent}`);
});

window.addEventListener("resize", draw);
window.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
    event.preventDefault();
    undoMove();
  }
  if (event.key.toLowerCase() === "r") restart(true);
  if (event.key === "Escape" && !resultModalEl.hidden) closeResultModal();
});

updateUi();
draw();
