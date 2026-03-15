const SAVE_KEY = "prestige-sweeper-save-v1";

const upgrades = [
  {
    id: "pointMultiplier",
    name: "Point Multiplier",
    description: "Each safe tile is worth more Minesweeper Points.",
    baseCost: 25,
    costScale: 3.2,
    maxLevel: 12,
    formatEffect: (state) => `${formatNumber(getPointValue(state))} points per safe tile`
  },
  {
    id: "boardSize",
    name: "Bigger Board",
    description: "Adds an extra row and column so every board has more room to farm safe clicks.",
    baseCost: 70,
    costScale: 5.5,
    maxLevel: 8,
    formatEffect: (state) => `${getBoardSize(state)} x ${getBoardSize(state)} board`
  },
  {
    id: "mineDensity",
    name: "Danger Permit",
    description: "Adds more mines to the board. Riskier boards mean denser score routes and bigger prestige rewards.",
    baseCost: 120,
    costScale: 4.8,
    maxLevel: 10,
    formatEffect: (state) => `${getMineCount(state)} mines per board`
  },
  {
    id: "lives",
    name: "Blast Padding",
    description: "Lets you survive more bomb touches before the board wipes.",
    baseCost: 200,
    costScale: 6.2,
    maxLevel: 5,
    formatEffect: (state) => `${getMaxLives(state)} bomb hits per board`
  },
  {
    id: "scanner",
    name: "Scanner Pulse",
    description: "A small chance that a clicked safe tile also reveals one extra safe tile for free.",
    baseCost: 350,
    costScale: 6.8,
    maxLevel: 8,
    formatEffect: (state) => `${Math.round(getScannerChance(state) * 100)}% bonus reveal chance`
  },
  {
    id: "startingPoints",
    name: "Investor Cache",
    description: "Start every fresh board with bonus Minesweeper Points, making early upgrades faster.",
    baseCost: 500,
    costScale: 7.2,
    maxLevel: 8,
    formatEffect: (state) => `+${formatNumber(getBoardStartBonus(state))} points on new boards`
  }
];

const goldenUpgrades = [
  {
    id: "goldenMultiplier",
    name: "Golden Efficiency",
    description: "Permanent multiplier to all Minesweeper Points gained.",
    baseCost: 3,
    costScale: 3,
    maxLevel: 10,
    formatEffect: (state) => `${formatNumber(getGoldenMultiplier(state))}x permanent point gain`
  },
  {
    id: "goldenLife",
    name: "Golden Shell",
    description: "Permanent extra bomb tolerance on every board, even after prestige.",
    baseCost: 5,
    costScale: 4,
    maxLevel: 5,
    formatEffect: (state) => `+${getGoldenLives(state)} permanent bomb hit buffer`
  },
  {
    id: "goldenBoard",
    name: "Golden Expansion",
    description: "Start each run with a larger board size already unlocked.",
    baseCost: 7,
    costScale: 4,
    maxLevel: 6,
    formatEffect: (state) => `+${getGoldenBoardBonus(state)} permanent board size`
  },
  {
    id: "goldenCache",
    name: "Golden Reserve",
    description: "Start every run with a stash of Minesweeper Points.",
    baseCost: 9,
    costScale: 4.5,
    maxLevel: 8,
    formatEffect: (state) => `+${formatNumber(getGoldenStartPoints(state))} starting points`
  }
];

const state = loadState();
let board = [];

const elements = {
  board: document.getElementById("board"),
  pointsDisplay: document.getElementById("pointsDisplay"),
  goldenPointsDisplay: document.getElementById("goldenPointsDisplay"),
  bestRunDisplay: document.getElementById("bestRunDisplay"),
  safeClicksDisplay: document.getElementById("safeClicksDisplay"),
  boardSizeDisplay: document.getElementById("boardSizeDisplay"),
  mineCountDisplay: document.getElementById("mineCountDisplay"),
  livesDisplay: document.getElementById("livesDisplay"),
  statusMessage: document.getElementById("statusMessage"),
  flagModeToggle: document.getElementById("flagModeToggle"),
  upgradeList: document.getElementById("upgradeList"),
  goldenUpgradeList: document.getElementById("goldenUpgradeList"),
  prestigeRewardDisplay: document.getElementById("prestigeRewardDisplay"),
  prestigeButton: document.getElementById("prestigeButton"),
  newBoardButton: document.getElementById("newBoardButton"),
  resetSaveButton: document.getElementById("resetSaveButton")
};

elements.newBoardButton.addEventListener("click", () => {
  resetBoard(true);
});

elements.resetSaveButton.addEventListener("click", () => {
  const confirmed = window.confirm("This will erase all Minesweeper Points, upgrades, and Golden Points. Continue?");
  if (!confirmed) {
    return;
  }

  localStorage.removeItem(SAVE_KEY);
  Object.assign(state, createFreshState());
  resetBoard(false);
  render();
});

elements.prestigeButton.addEventListener("click", () => {
  if (!canPrestige(state)) {
    return;
  }

  const reward = calculatePrestigeReward(state);
  const confirmed = window.confirm(`Prestige now for ${formatNumber(reward)} Golden Points? This resets your normal upgrades and Minesweeper Points.`);
  if (!confirmed) {
    return;
  }

  const preservedGoldenPoints = state.goldenPoints + reward;
  const preservedGoldenUpgrades = { ...state.goldenUpgradeLevels };
  const preservedPrestigeCount = state.prestigeCount + 1;
  const preservedLifetimeGolden = state.lifetimeGoldenPoints + reward;
  const bestRun = Math.max(state.bestRun, state.points);

  Object.assign(state, createFreshState());
  state.goldenPoints = preservedGoldenPoints;
  state.goldenUpgradeLevels = preservedGoldenUpgrades;
  state.prestigeCount = preservedPrestigeCount;
  state.lifetimeGoldenPoints = preservedLifetimeGolden;
  state.bestRun = bestRun;

  resetBoard(false);
  elements.statusMessage.textContent = `Prestige complete. Your new Golden Points are ready to spend.`;
  render();
});

initialize();

function initialize() {
  if (!state.boardActive) {
    resetBoard(false);
  } else {
    board = createBoardFromSave(state.savedBoard);
  }

  render();
}

function createFreshState() {
  return {
    points: 0,
    goldenPoints: 0,
    bestRun: 0,
    totalSafeClicks: 0,
    currentSafeClicks: 0,
    livesRemaining: 1,
    boardActive: false,
    boardSeed: 0,
    savedBoard: null,
    prestigeCount: 0,
    lifetimeGoldenPoints: 0,
    upgradeLevels: Object.fromEntries(upgrades.map((upgrade) => [upgrade.id, 0])),
    goldenUpgradeLevels: Object.fromEntries(goldenUpgrades.map((upgrade) => [upgrade.id, 0]))
  };
}

function loadState() {
  const fresh = createFreshState();
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) {
    return fresh;
  }

  try {
    const parsed = JSON.parse(raw);
    return {
      ...fresh,
      ...parsed,
      upgradeLevels: { ...fresh.upgradeLevels, ...parsed.upgradeLevels },
      goldenUpgradeLevels: { ...fresh.goldenUpgradeLevels, ...parsed.goldenUpgradeLevels }
    };
  } catch (error) {
    console.warn("Failed to load save, using a clean state.", error);
    return fresh;
  }
}

function saveState() {
  state.savedBoard = board;
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

function getPointValue(currentState) {
  const regularBonus = currentState.upgradeLevels.pointMultiplier * 2;
  return 1 + regularBonus + getGoldenMultiplier(currentState) - 1;
}

function getGoldenMultiplier(currentState) {
  return 1 + currentState.goldenUpgradeLevels.goldenMultiplier;
}

function getBoardSize(currentState) {
  return 6 + currentState.upgradeLevels.boardSize + getGoldenBoardBonus(currentState);
}

function getGoldenBoardBonus(currentState) {
  return currentState.goldenUpgradeLevels.goldenBoard;
}

function getMineCount(currentState) {
  const size = getBoardSize(currentState);
  const base = Math.max(6, Math.floor(size * 1.1));
  return Math.min(size * size - 1, base + currentState.upgradeLevels.mineDensity * 2 + currentState.prestigeCount);
}

function getMaxLives(currentState) {
  return 1 + currentState.upgradeLevels.lives + getGoldenLives(currentState);
}

function getGoldenLives(currentState) {
  return currentState.goldenUpgradeLevels.goldenLife;
}

function getScannerChance(currentState) {
  return Math.min(0.45, currentState.upgradeLevels.scanner * 0.05);
}

function getBoardStartBonus(currentState) {
  return currentState.upgradeLevels.startingPoints * 50;
}

function getGoldenStartPoints(currentState) {
  return currentState.goldenUpgradeLevels.goldenCache * 500;
}

function getUpgradeCost(upgrade, currentLevel) {
  return Math.floor(upgrade.baseCost * Math.pow(upgrade.costScale, currentLevel));
}

function resetBoard(isManualReset) {
  const size = getBoardSize(state);
  const mineCount = getMineCount(state);
  board = buildBoard(size, mineCount);
  state.currentSafeClicks = 0;
  state.livesRemaining = getMaxLives(state);
  state.boardActive = true;

  const boardStartBonus = getBoardStartBonus(state);
  if (isManualReset) {
    elements.statusMessage.textContent = "New board deployed. Safe tiles are paying out again.";
  } else if (!state.savedBoard) {
    elements.statusMessage.textContent = "Find the safe path. Every correct tile is worth points.";
  }

  if (boardStartBonus > 0 || getGoldenStartPoints(state) > 0) {
    const startGain = boardStartBonus + getGoldenStartPoints(state);
    state.points += startGain;
    elements.statusMessage.textContent = `Fresh board bonus: +${formatNumber(startGain)} points.`;
  }

  saveBestRun();
  saveState();
}

function buildBoard(size, mineCount) {
  const cells = Array.from({ length: size * size }, (_, index) => ({
    index,
    isMine: false,
    revealed: false,
    flagged: false,
    adjacent: 0
  }));

  const mineIndices = shuffle([...Array(size * size).keys()]).slice(0, mineCount);
  for (const index of mineIndices) {
    cells[index].isMine = true;
  }

  for (let index = 0; index < cells.length; index += 1) {
    cells[index].adjacent = getNeighbors(index, size)
      .map((neighbor) => cells[neighbor])
      .filter((cell) => cell.isMine).length;
  }

  return cells;
}

function createBoardFromSave(savedBoard) {
  if (!Array.isArray(savedBoard) || savedBoard.length === 0) {
    return buildBoard(getBoardSize(state), getMineCount(state));
  }

  return savedBoard.map((cell) => ({ ...cell }));
}

function handleTileClick(index) {
  const cell = board[index];
  if (!cell || cell.revealed) {
    return;
  }

  if (elements.flagModeToggle.checked) {
    toggleFlag(index);
    return;
  }

  if (cell.flagged) {
    return;
  }

  if (cell.isMine) {
    cell.revealed = true;
    state.livesRemaining -= 1;

    if (state.livesRemaining <= 0) {
      revealAllMines();
      state.boardActive = false;
      saveBestRun();
      elements.statusMessage.textContent = "Board lost. A fresh field has been generated.";
      render();
      resetBoard(false);
      return;
    }

    elements.statusMessage.textContent = `Bomb hit absorbed. ${state.livesRemaining} hit${state.livesRemaining === 1 ? "" : "s"} left.`;
    saveState();
    render();
    return;
  }

  revealSafeCluster(index);
  maybeTriggerScanner();
  saveState();
  render();
}

function toggleFlag(index) {
  const cell = board[index];
  if (!cell || cell.revealed) {
    return;
  }

  cell.flagged = !cell.flagged;
  elements.statusMessage.textContent = cell.flagged ? "Tile flagged." : "Flag removed.";
  saveState();
  render();
}

function revealSafeCluster(startIndex) {
  const size = getBoardSize(state);
  const queue = [startIndex];
  const visited = new Set();

  while (queue.length > 0) {
    const index = queue.shift();
    if (visited.has(index)) {
      continue;
    }
    visited.add(index);

    const cell = board[index];
    if (!cell || cell.revealed || cell.flagged || cell.isMine) {
      continue;
    }

    revealSafeCell(cell);

    if (cell.adjacent === 0) {
      for (const neighbor of getNeighbors(index, size)) {
        if (!visited.has(neighbor)) {
          queue.push(neighbor);
        }
      }
    }
  }
}

function revealSafeCell(cell) {
  if (cell.revealed || cell.isMine) {
    return;
  }

  cell.revealed = true;
  const gain = getPointValue(state);
  state.points += gain;
  state.currentSafeClicks += 1;
  state.totalSafeClicks += 1;
  saveBestRun();

  if (allSafeTilesRevealed()) {
    const clearBonus = Math.max(100, Math.floor(getMineCount(state) * getBoardSize(state) * getGoldenMultiplier(state)));
    state.points += clearBonus;
    elements.statusMessage.textContent = `Board cleared. Bonus +${formatNumber(clearBonus)} points. New field deployed.`;
    state.boardActive = false;
    saveState();
    render();
    resetBoard(false);
  } else {
    elements.statusMessage.textContent = `Safe click confirmed. +${formatNumber(gain)} points.`;
  }
}

function maybeTriggerScanner() {
  const chance = getScannerChance(state);
  if (chance <= 0 || Math.random() >= chance) {
    return;
  }

  const hiddenSafeCells = board.filter((cell) => !cell.revealed && !cell.isMine && !cell.flagged);
  if (hiddenSafeCells.length === 0) {
    return;
  }

  const extraReveal = hiddenSafeCells[Math.floor(Math.random() * hiddenSafeCells.length)];
  revealSafeCell(extraReveal);
  elements.statusMessage.textContent = "Scanner pulse triggered an extra safe reveal.";
}

function revealAllMines() {
  for (const cell of board) {
    if (cell.isMine) {
      cell.revealed = true;
    }
  }
}

function allSafeTilesRevealed() {
  return board.every((cell) => cell.isMine || cell.revealed);
}

function getNeighbors(index, size) {
  const x = index % size;
  const y = Math.floor(index / size);
  const neighbors = [];

  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (dx === 0 && dy === 0) {
        continue;
      }

      const nextX = x + dx;
      const nextY = y + dy;
      if (nextX >= 0 && nextX < size && nextY >= 0 && nextY < size) {
        neighbors.push(nextY * size + nextX);
      }
    }
  }

  return neighbors;
}

function shuffle(list) {
  const copy = [...list];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[randomIndex]] = [copy[randomIndex], copy[index]];
  }
  return copy;
}

function buyUpgrade(upgradeId, isGolden = false) {
  const list = isGolden ? goldenUpgrades : upgrades;
  const levels = isGolden ? state.goldenUpgradeLevels : state.upgradeLevels;
  const currencyKey = isGolden ? "goldenPoints" : "points";
  const upgrade = list.find((item) => item.id === upgradeId);

  if (!upgrade) {
    return;
  }

  const currentLevel = levels[upgradeId];
  if (currentLevel >= upgrade.maxLevel) {
    return;
  }

  const cost = getUpgradeCost(upgrade, currentLevel);
  if (state[currencyKey] < cost) {
    return;
  }

  state[currencyKey] -= cost;
  levels[upgradeId] += 1;

  if (upgradeId === "lives") {
    state.livesRemaining = Math.max(state.livesRemaining, getMaxLives(state));
  }

  if (upgradeId === "boardSize" || upgradeId === "mineDensity") {
    resetBoard(false);
  } else {
    saveState();
    render();
  }
}

function render() {
  renderStats();
  renderBoard();
  renderUpgrades();
  renderGoldenUpgrades();
  saveState();
}

function renderStats() {
  elements.pointsDisplay.textContent = formatNumber(state.points);
  elements.goldenPointsDisplay.textContent = formatNumber(state.goldenPoints);
  elements.bestRunDisplay.textContent = formatNumber(state.bestRun);
  elements.safeClicksDisplay.textContent = formatNumber(state.currentSafeClicks);
  elements.boardSizeDisplay.textContent = `${getBoardSize(state)} x ${getBoardSize(state)}`;
  elements.mineCountDisplay.textContent = formatNumber(getMineCount(state));
  elements.livesDisplay.textContent = formatNumber(state.livesRemaining);

  const reward = calculatePrestigeReward(state);
  elements.prestigeRewardDisplay.textContent = `${formatNumber(reward)} Golden Points`;
  elements.prestigeButton.disabled = !canPrestige(state);
}

function renderBoard() {
  const size = getBoardSize(state);
  elements.board.style.gridTemplateColumns = `repeat(${size}, minmax(0, 1fr))`;
  elements.board.innerHTML = "";

  for (const cell of board) {
    const button = document.createElement("button");
    button.className = "tile";
    button.type = "button";

    if (cell.revealed) {
      button.classList.add("revealed");
      if (cell.isMine) {
        button.classList.add("mine");
        button.textContent = "X";
      } else {
        button.textContent = cell.adjacent === 0 ? "" : String(cell.adjacent);
        if (cell.adjacent === 0) {
          button.classList.add("zero");
        }
      }
    } else if (cell.flagged) {
      button.classList.add("flagged");
      button.textContent = "!";
    }

    button.setAttribute("aria-label", `Tile ${cell.index + 1}`);
    button.addEventListener("click", () => handleTileClick(cell.index));
    button.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      toggleFlag(cell.index);
    });

    elements.board.appendChild(button);
  }
}

function renderUpgrades() {
  elements.upgradeList.innerHTML = "";

  for (const upgrade of upgrades) {
    const level = state.upgradeLevels[upgrade.id];
    const card = document.createElement("article");
    card.className = "upgrade-card";

    const cost = level >= upgrade.maxLevel ? "Maxed" : `${formatNumber(getUpgradeCost(upgrade, level))} MP`;
    const disabled = level >= upgrade.maxLevel || state.points < getUpgradeCost(upgrade, level);

    card.innerHTML = `
      <header>
        <div>
          <h3>${upgrade.name}</h3>
          <p class="upgrade-description">${upgrade.description}</p>
        </div>
        <div class="upgrade-meta">Lv ${level}/${upgrade.maxLevel}<br>${cost}</div>
      </header>
      <p class="upgrade-description">${upgrade.formatEffect(state)}</p>
      <button type="button" ${disabled ? "disabled" : ""}>Buy Upgrade</button>
    `;

    card.querySelector("button").addEventListener("click", () => buyUpgrade(upgrade.id));
    elements.upgradeList.appendChild(card);
  }
}

function renderGoldenUpgrades() {
  elements.goldenUpgradeList.innerHTML = "";

  for (const upgrade of goldenUpgrades) {
    const level = state.goldenUpgradeLevels[upgrade.id];
    const card = document.createElement("article");
    card.className = "upgrade-card golden";

    const cost = level >= upgrade.maxLevel ? "Maxed" : `${formatNumber(getUpgradeCost(upgrade, level))} GP`;
    const disabled = level >= upgrade.maxLevel || state.goldenPoints < getUpgradeCost(upgrade, level);

    card.innerHTML = `
      <header>
        <div>
          <h3>${upgrade.name}</h3>
          <p class="upgrade-description">${upgrade.description}</p>
        </div>
        <div class="upgrade-meta">Lv ${level}/${upgrade.maxLevel}<br>${cost}</div>
      </header>
      <p class="upgrade-description">${upgrade.formatEffect(state)}</p>
      <button type="button" ${disabled ? "disabled" : ""}>Buy Golden Upgrade</button>
    `;

    card.querySelector("button").addEventListener("click", () => buyUpgrade(upgrade.id, true));
    elements.goldenUpgradeList.appendChild(card);
  }
}

function allNormalUpgradesMaxed(currentState) {
  return upgrades.every((upgrade) => currentState.upgradeLevels[upgrade.id] >= upgrade.maxLevel);
}

function canPrestige(currentState) {
  return allNormalUpgradesMaxed(currentState) && currentState.points >= 2000000000;
}

function calculatePrestigeReward(currentState) {
  if (!allNormalUpgradesMaxed(currentState)) {
    return 0;
  }

  if (currentState.points < 2000000000) {
    return 0;
  }

  const overflow = currentState.points / 2000000000;
  const boardFactor = getBoardSize(currentState) + getMineCount(currentState);
  return Math.max(1, Math.floor(Math.sqrt(overflow) * (8 + boardFactor / 5)));
}

function saveBestRun() {
  state.bestRun = Math.max(state.bestRun, state.points);
}

function formatNumber(value) {
  if (value < 1000) {
    return value.toLocaleString("en-US");
  }

  const suffixes = [
    { value: 1e15, suffix: "Qa" },
    { value: 1e12, suffix: "T" },
    { value: 1e9, suffix: "B" },
    { value: 1e6, suffix: "M" },
    { value: 1e3, suffix: "K" }
  ];

  const match = suffixes.find((entry) => value >= entry.value);
  if (!match) {
    return value.toLocaleString("en-US");
  }

  return `${(value / match.value).toFixed(value >= match.value * 100 ? 0 : 2)}${match.suffix}`;
}
