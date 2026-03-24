const levelNameEl = document.getElementById("levelName");
const scoreEl = document.getElementById("score");
const targetEquationEl = document.getElementById("targetEquation");
const nextTokenHintEl = document.getElementById("nextTokenHint");
const feedbackEl = document.getElementById("feedback");
const parkingLotEl = document.getElementById("parkingLot");
const equationLaneEl = document.getElementById("equationLane");
const resultValueEl = document.getElementById("resultValue");
const restartBtn = document.getElementById("restartBtn");
const nextLevelBtn = document.getElementById("nextLevelBtn");
const gameCompleteOverlayEl = document.getElementById("gameCompleteOverlay");
const playAgainBtn = document.getElementById("playAgainBtn");

const levels = Array.isArray(window.BODMAS_LEVELS) ? window.BODMAS_LEVELS : [];

const LOT_COLUMNS = 6;
const LOT_ROWS = 5;
const LOT_CELL_COUNT = LOT_COLUMNS * LOT_ROWS;

const state = {
    levelIndex: 0,
    score: 0,
    buses: [],
    laneTokens: [],
    operationDisplayBySource: new Map(),
    activeBusEl: null,
    gameLocked: false,
    solvedValue: null,
    uidCounter: 1,
    history: []
};

let historyPanelEl = null;

function uid(prefix) {
    const id = `${prefix}-${state.uidCounter}`;
    state.uidCounter += 1;
    return id;
}

function tokenizeEquation(equation) {
    return equation.trim().split(/\s+/).filter(Boolean);
}

function isNumericToken(token) {
    return /^-?\d+(?:\.\d+)?$/.test(token);
}

function formatNumber(value) {
    return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(4)));
}

function toSubscriptDigits(value) {
    const map = {
        "0": "₀",
        "1": "₁",
        "2": "₂",
        "3": "₃",
        "4": "₄",
        "5": "₅",
        "6": "₆",
        "7": "₇",
        "8": "₈",
        "9": "₉"
    };

    return String(value)
        .split("")
        .map((char) => map[char] || char)
        .join("");
}

function buildOperationDisplayMap(laneTokens) {
    const groups = new Map();
    const result = new Map();

    laneTokens
        .filter((token) => token.kind === "op")
        .forEach((token) => {
            if (!groups.has(token.symbol)) {
                groups.set(token.symbol, []);
            }
            groups.get(token.symbol).push(token);
        });

    groups.forEach((tokens, symbol) => {
        tokens.sort((a, b) => a.sourceIndex - b.sourceIndex);

        if (tokens.length === 1) {
            result.set(tokens[0].sourceIndex, symbol);
            return;
        }

        tokens.forEach((token, index) => {
            result.set(token.sourceIndex, `${symbol}${toSubscriptDigits(index + 1)}`);
        });
    });

    return result;
}

function getOperationDisplayLabel(symbol, sourceIndex) {
    return state.operationDisplayBySource.get(sourceIndex) || symbol;
}

function setFeedback(message, tone = "neutral") {
    feedbackEl.textContent = message;
    feedbackEl.classList.remove("ok", "bad");
    if (tone === "ok") {
        feedbackEl.classList.add("ok");
    }
    if (tone === "bad") {
        feedbackEl.classList.add("bad");
    }
}

function ensureHistoryPanel() {
    if (historyPanelEl) {
        return;
    }

    historyPanelEl = document.createElement("section");
    historyPanelEl.className = "history-panel";
    historyPanelEl.innerHTML = "<h3>Solve History</h3><div id=\"historyList\" class=\"history-list\"></div>";

    const queueWrap = document.querySelector(".queue-wrap");
    queueWrap.appendChild(historyPanelEl);
}

function renderHistory() {
    ensureHistoryPanel();
    const listEl = historyPanelEl.querySelector("#historyList");
    listEl.innerHTML = "";

    if (!state.history.length) {
        const empty = document.createElement("p");
        empty.className = "history-empty";
        empty.textContent = "No reductions yet. Click the correct operator bus to start solving.";
        listEl.appendChild(empty);
        return;
    }

    state.history.forEach((entry, index) => {
        const row = document.createElement("p");
        row.className = "history-item";
        row.textContent = `${index + 1}. ${entry}`;
        listEl.appendChild(row);
    });
}

function pushHistory(entry) {
    state.history.push(entry);
    renderHistory();
}

function toLaneTokens(equationTokens) {
    const stack = [];

    return equationTokens.map((token, sourceIndex) => {
        if (isNumericToken(token)) {
            return { id: uid("num"), kind: "num", value: Number(token) };
        }

        if (["+", "-", "*", "/"].includes(token)) {
            return { id: uid("op"), kind: "op", symbol: token, sourceIndex };
        }

        if (token === "(") {
            const pairId = uid("pair");
            stack.push(pairId);
            return { id: uid("lp"), kind: "lp", pairId };
        }

        if (token === ")") {
            const pairId = stack.pop();
            if (!pairId) {
                throw new Error("Invalid equation: unmatched closing parenthesis.");
            }
            return { id: uid("rp"), kind: "rp", pairId };
        }

        throw new Error(`Unsupported token '${token}'.`);
    });
}

function laneTokenText(token) {
    if (token.kind === "num") {
        return formatNumber(token.value);
    }
    if (token.kind === "op") {
        return getOperationDisplayLabel(token.symbol, token.sourceIndex);
    }
    return token.kind === "lp" ? "(" : ")";
}

function countItems(array) {
    const counter = new Map();
    array.forEach((item) => {
        counter.set(item, (counter.get(item) || 0) + 1);
    });
    return counter;
}

function validateLevelDefinition(level, laneTokens) {
    const numberTokens = laneTokens
        .filter((token) => token.kind === "num")
        .map((token) => formatNumber(token.value));

    const levelNumbers = (level.numbers || []).map((n) => formatNumber(Number(n)));
    const expectedNumberCounts = countItems(numberTokens);
    const providedNumberCounts = countItems(levelNumbers);

    const numbersMatch = [...expectedNumberCounts.entries()].every(([token, count]) => (providedNumberCounts.get(token) || 0) === count)
        && [...providedNumberCounts.entries()].every(([token, count]) => (expectedNumberCounts.get(token) || 0) === count);

    if (!numbersMatch) {
        throw new Error(`Level ${level.id} numbers do not match target equation.`);
    }

    const operatorList = laneTokens
        .filter((token) => token.kind === "op")
        .map((token) => token.symbol);

    const expectedOpCounts = countItems(operatorList);
    const providedOpCounts = countItems((level.operators || []).map((op) => String(op)));

    const operatorsMatch = [...expectedOpCounts.entries()].every(([token, count]) => (providedOpCounts.get(token) || 0) === count)
        && [...providedOpCounts.entries()].every(([token, count]) => (expectedOpCounts.get(token) || 0) === count);

    if (!operatorsMatch) {
        throw new Error(`Level ${level.id} operators do not match target equation buses.`);
    }

    const placements = Array.isArray(level.busPlacements) ? level.busPlacements : [];
    if (placements.length !== operatorList.length) {
        throw new Error(`Level ${level.id} must define one bus placement per operator.`);
    }

    const placementSymbols = placements.map((p) => String(p.symbol));
    const placementCounts = countItems(placementSymbols);

    const symbolsMatch = [...expectedOpCounts.entries()].every(([token, count]) => (placementCounts.get(token) || 0) === count)
        && [...placementCounts.entries()].every(([token, count]) => (expectedOpCounts.get(token) || 0) === count);

    if (!symbolsMatch) {
        throw new Error(`Level ${level.id} bus placements symbols do not match equation operators.`);
    }

    const occupied = new Set();
    placements.forEach((placement, index) => {
        const row = Number(placement.row);
        const col = Number(placement.col);

        if (!Number.isInteger(row) || !Number.isInteger(col)) {
            throw new Error(`Level ${level.id} bus placement #${index + 1} has non-integer coordinates.`);
        }

        if (row < 0 || row >= LOT_ROWS || col < 0 || col >= LOT_COLUMNS) {
            throw new Error(`Level ${level.id} bus placement #${index + 1} is out of lot bounds.`);
        }

        const key = `${row}-${col}`;
        if (occupied.has(key)) {
            throw new Error(`Level ${level.id} has overlapping bus placements at row ${row}, col ${col}.`);
        }

        occupied.add(key);
    });
}

function buildBusesFromLevel(level) {
    const operatorQueues = new Map();

    state.laneTokens
        .filter((token) => token.kind === "op")
        .forEach((token) => {
            if (!operatorQueues.has(token.symbol)) {
                operatorQueues.set(token.symbol, []);
            }
            operatorQueues.get(token.symbol).push(token);
        });

    return level.busPlacements.map((placement) => {
        const row = Number(placement.row);
        const col = Number(placement.col);
        const symbol = String(placement.symbol);
        const queue = operatorQueues.get(symbol) || [];
        const mappedOp = queue.shift();

        if (!mappedOp) {
            throw new Error(`No remaining equation operator available for bus '${symbol}'.`);
        }

        return {
            id: uid("bus"),
            symbol,
            label: getOperationDisplayLabel(symbol, mappedOp.sourceIndex),
            operationIndex: mappedOp.sourceIndex,
            exited: false,
            row,
            col,
            slot: (row * LOT_COLUMNS) + col
        };
    });
}

function computeDepthAtIndex(tokens, index) {
    let depth = 0;
    for (let i = 0; i < index; i += 1) {
        if (tokens[i].kind === "lp") {
            depth += 1;
        }
        if (tokens[i].kind === "rp") {
            depth -= 1;
        }
    }
    return depth;
}

function nextReducibleOperator(tokens) {
    const operatorEntries = [];

    tokens.forEach((token, index) => {
        if (token.kind !== "op") {
            return;
        }

        const left = tokens[index - 1];
        const right = tokens[index + 1];

        if (!left || !right || left.kind !== "num" || right.kind !== "num") {
            return;
        }

        operatorEntries.push({
            index,
            symbol: token.symbol,
            depth: computeDepthAtIndex(tokens, index),
            sourceIndex: token.sourceIndex
        });
    });

    if (!operatorEntries.length) {
        return null;
    }

    const maxDepth = Math.max(...operatorEntries.map((entry) => entry.depth));
    const deepest = operatorEntries.filter((entry) => entry.depth === maxDepth);

    const precedenceOf = (symbol) => {
        if (symbol === "*" || symbol === "/") {
            return 1;
        }
        return 2;
    };

    let best = deepest[0];
    deepest.forEach((entry) => {
        const bestPrecedence = precedenceOf(best.symbol);
        const entryPrecedence = precedenceOf(entry.symbol);

        if (entryPrecedence < bestPrecedence) {
            best = entry;
            return;
        }

        if (entryPrecedence === bestPrecedence && entry.index < best.index) {
            best = entry;
        }
    });

    return best;
}

function dissolveResolvedParentheses() {
    let changed = false;

    while (true) {
        let dissolvedOne = false;

        for (let i = 0; i < state.laneTokens.length - 2; i += 1) {
            const a = state.laneTokens[i];
            const b = state.laneTokens[i + 1];
            const c = state.laneTokens[i + 2];

            if (a.kind === "lp" && b.kind === "num" && c.kind === "rp" && a.pairId === c.pairId) {
                state.laneTokens.splice(i, 3, {
                    id: uid("num"),
                    kind: "num",
                    value: b.value
                });
                dissolvedOne = true;
                changed = true;
                break;
            }
        }

        if (!dissolvedOne) {
            break;
        }
    }

    return changed;
}

function getNextRequiredAction() {
    const opAction = nextReducibleOperator(state.laneTokens);

    if (!opAction && state.laneTokens.length === 1 && state.laneTokens[0].kind === "num") {
        return null;
    }

    if (!opAction) {
        throw new Error("Equation is in an invalid intermediate state.");
    }

    return {
        type: "op",
        symbol: opAction.symbol,
        index: opAction.index,
        sourceIndex: opAction.sourceIndex
    };
}

function calculate(left, operator, right) {
    switch (operator) {
        case "+":
            return left + right;
        case "-":
            return left - right;
        case "*":
            return left * right;
        case "/":
            return left / right;
        default:
            throw new Error(`Unsupported operator '${operator}'.`);
    }
}

function renderLane(highlightRange = null) {
    equationLaneEl.innerHTML = "";

    state.laneTokens.forEach((token, index) => {
        const node = document.createElement("span");
        node.className = "equation-token";
        node.dataset.kind = token.kind;
        node.textContent = laneTokenText(token);

        if (token.kind === "op") {
            node.classList.add("operator");
        }

        if (token.kind === "num") {
            node.classList.add("number");
        }

        if (highlightRange && index >= highlightRange.start && index <= highlightRange.end) {
            node.classList.add("solve-focus");
        }

        equationLaneEl.appendChild(node);
    });
}

function createBusButton(bus) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "bus";
    btn.dataset.busId = bus.id;
    btn.dataset.operationIndex = String(bus.operationIndex);
    btn.textContent = bus.label;

    if (bus.exited) {
        btn.disabled = true;
        btn.classList.add("is-gone");
    }

    btn.addEventListener("click", () => handleBusClick(bus.id, btn));
    return btn;
}

function renderBuses() {
    parkingLotEl.innerHTML = "";

    const slotToBus = new Map();
    state.buses.forEach((bus) => {
        slotToBus.set(bus.slot, bus);
    });

    for (let i = 0; i < LOT_CELL_COUNT; i += 1) {
        const cell = document.createElement("div");
        cell.className = "lot-cell";

        const bus = slotToBus.get(i);
        if (bus) {
            cell.appendChild(createBusButton(bus));
        }

        parkingLotEl.appendChild(cell);
    }
}

function updateHud(level) {
    levelNameEl.textContent = `${level.id}. ${level.name}`;
    scoreEl.textContent = String(state.score);
    targetEquationEl.textContent = level.targetEquation;

    const action = getNextRequiredAction();
    nextTokenHintEl.textContent = action ? describeOperation(action.symbol, action.sourceIndex) : "Fully Solved";

    nextLevelBtn.disabled = !(!action && state.levelIndex < levels.length - 1);
}

function animateBusTravel(busElement, label) {
    const start = busElement.getBoundingClientRect();
    const lane = equationLaneEl.getBoundingClientRect();

    const travel = document.createElement("div");
    travel.className = "travel-bus";
    travel.textContent = label;
    travel.style.left = `${start.left + window.scrollX}px`;
    travel.style.top = `${start.top + window.scrollY}px`;

    document.body.appendChild(travel);

    const targetLeft = lane.left + window.scrollX + 24;
    const targetTop = lane.top + window.scrollY + 22;

    requestAnimationFrame(() => {
        travel.style.transform = `translate(${targetLeft - (start.left + window.scrollX)}px, ${targetTop - (start.top + window.scrollY)}px) scale(0.78)`;
        travel.style.opacity = "0";
    });

    window.setTimeout(() => {
        travel.remove();
    }, 420);
}

function jamBus(busEl, expectedLabel) {
    busEl.classList.add("jam");
    setFeedback(`Jam! '${busEl.textContent}' cannot move now. Required: '${expectedLabel}'.`, "bad");
    window.setTimeout(() => busEl.classList.remove("jam"), 360);
}

function describeOperation(symbol, sourceIndex) {
    return `${getOperationDisplayLabel(symbol, sourceIndex)} (#${sourceIndex + 1})`;
}

function pathBlockedBus(busEl) {
    busEl.classList.add("path-blocked");
    setFeedback("Path Blocked! Clear the buses to the right before exiting this one.", "bad");
    window.setTimeout(() => busEl.classList.remove("path-blocked"), 420);
}

function hasClearPathToRight(bus) {
    for (let col = bus.col + 1; col < LOT_COLUMNS; col += 1) {
        const blocker = state.buses.find((candidate) => !candidate.exited && candidate.row === bus.row && candidate.col === col);
        if (blocker) {
            return false;
        }
    }
    return true;
}

function applyOperatorStep(step) {
    const left = state.laneTokens[step.index - 1];
    const op = state.laneTokens[step.index];
    const right = state.laneTokens[step.index + 1];

    const result = calculate(left.value, op.symbol, right.value);
    const reducedText = `op#${step.sourceIndex + 1}: ${formatNumber(left.value)} ${op.symbol} ${formatNumber(right.value)} -> ${formatNumber(result)}`;

    state.laneTokens.splice(step.index - 1, 3, {
        id: uid("num"),
        kind: "num",
        value: result
    });

    const dissolved = dissolveResolvedParentheses();

    state.score += 10;
    resultValueEl.textContent = formatNumber(result);
    setFeedback(dissolved ? `Solved: ${reducedText}. Brackets dissolved automatically.` : `Solved: ${reducedText}`, "ok");
    pushHistory(dissolved ? `${reducedText} | auto-clear ()` : reducedText);
}

function completeGame() {
    nextLevelBtn.style.display = "none";
    if (gameCompleteOverlayEl) {
        gameCompleteOverlayEl.hidden = false;
    }
}

function resetGameOverlayState() {
    nextLevelBtn.style.display = "inline-flex";
    if (gameCompleteOverlayEl) {
        gameCompleteOverlayEl.hidden = true;
    }
}

function checkWin() {
    if (state.laneTokens.length === 1 && state.laneTokens[0].kind === "num") {
        state.gameLocked = true;
        const finalValue = formatNumber(state.laneTokens[0].value);
        state.solvedValue = state.laneTokens[0].value;
        resultValueEl.textContent = finalValue;
        setFeedback(`Level cleared! Final value: ${finalValue}`, "ok");
        nextTokenHintEl.textContent = "Fully Solved";

        if (state.levelIndex >= levels.length - 1) {
            completeGame();
        } else {
            nextLevelBtn.disabled = false;
        }
    }
}

function handleBusClick(busId, busEl) {
    if (state.gameLocked || state.activeBusEl) {
        return;
    }

    const bus = state.buses.find((item) => item.id === busId);
    if (!bus || bus.exited) {
        return;
    }

    const nextAction = getNextRequiredAction();
    if (!nextAction) {
        return;
    }

    const expectedOperation = describeOperation(nextAction.symbol, nextAction.sourceIndex);
    const isCorrectOperator = bus.operationIndex === nextAction.sourceIndex;

    if (!isCorrectOperator) {
        jamBus(busEl, expectedOperation);
        return;
    }

    if (!hasClearPathToRight(bus)) {
        pathBlockedBus(busEl);
        return;
    }

    state.activeBusEl = busEl;
    bus.exited = true;
    busEl.disabled = true;
    busEl.classList.add("exit");

    animateBusTravel(busEl, bus.label);

    renderLane({ start: nextAction.index - 1, end: nextAction.index + 1 });
    window.setTimeout(() => {
        applyOperatorStep(nextAction);
        renderLane();
        renderBuses();
        updateHud(levels[state.levelIndex]);
        checkWin();
        state.activeBusEl = null;
    }, 380);
}

function prepareLevel(levelIndex) {
    const level = levels[levelIndex];
    const equationTokens = tokenizeEquation(level.targetEquation);

    state.uidCounter = 1;
    state.laneTokens = toLaneTokens(equationTokens);
    state.operationDisplayBySource = buildOperationDisplayMap(state.laneTokens);
    validateLevelDefinition(level, state.laneTokens);

    state.buses = buildBusesFromLevel(level);
    state.activeBusEl = null;
    state.gameLocked = false;
    state.solvedValue = null;
    state.history = [];

    dissolveResolvedParentheses();
    resetGameOverlayState();

    resultValueEl.textContent = "-";

    renderLane();
    renderBuses();
    renderHistory();
    updateHud(level);
    setFeedback("Pre-built equation loaded. Solve in BODMAS order and only exit buses with a clear path to the right.");
}

function startGame() {
    if (!levels.length) {
        setFeedback("No levels found in PHP level data.", "bad");
        return;
    }

    try {
        prepareLevel(state.levelIndex);
    } catch (error) {
        state.gameLocked = true;
        setFeedback(error.message || "Failed to load level.", "bad");
    }
}

restartBtn.addEventListener("click", () => {
    try {
        prepareLevel(state.levelIndex);
    } catch (error) {
        state.gameLocked = true;
        setFeedback(error.message || "Failed to restart level.", "bad");
    }
});

nextLevelBtn.addEventListener("click", () => {
    if (state.levelIndex >= levels.length - 1) {
        return;
    }

    state.levelIndex += 1;
    try {
        prepareLevel(state.levelIndex);
    } catch (error) {
        state.gameLocked = true;
        setFeedback(error.message || "Failed to load next level.", "bad");
    }
});

if (playAgainBtn) {
    playAgainBtn.addEventListener("click", () => {
        state.levelIndex = 0;
        state.score = 0;
        try {
            prepareLevel(state.levelIndex);
        } catch (error) {
            state.gameLocked = true;
            setFeedback(error.message || "Failed to restart game.", "bad");
        }
    });
}

startGame();
