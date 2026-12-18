import { Chess } from "https://esm.sh/chess.js@1.4.0";



let game = new Chess();

let mode = "local";
let difficulty = "medium";
let computerColor = "b";

let selectedSquare = null;
let possibleMoves = [];
let lastMove = null;
let pendingPromotion = null;
let thinking = false;
let gameStarted = false;



const pieceImages = {
    w: {
        k: "wK.svg",
        q: "wQ.svg",
        r: "wR.svg",
        b: "wB.svg",
        n: "wN.svg",
        p: "wP.svg"
    },

    b: {
        k: "bK.svg",
        q: "bQ.svg",
        r: "bR.svg",
        b: "bB.svg",
        n: "bN.svg",
        p: "bP.svg"
    }
};


const boardElement = document.getElementById("board");
const statusElement = document.getElementById("game-status");

const historyElement = document.getElementById("history-list");

const sidebar = document.getElementById("sidebar");

const restartButton = document.getElementById("restart-btn");
const undoButton = document.getElementById("undo-btn");

const modeButtons = document.querySelectorAll(".mode-button");

const computerColorSelect =
    document.getElementById("computer-color");

const difficultySelect =
    document.getElementById("difficulty-select");

const promotionPicker =
    document.getElementById("promotion-picker");

const promotionOptions =
    document.getElementById("promotion-options");


let audioContext = null;

function playMoveSound(capture = false) {
    try {
        audioContext ??= new (
            window.AudioContext || window.webkitAudioContext
        )();

        if (audioContext.state === "suspended") {
            audioContext.resume();
        }

        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        oscillator.frequency.value = capture ? 240 : 420;
        oscillator.type = "sine";

        gain.gain.setValueAtTime(
            0.12,
            audioContext.currentTime
        );

        gain.gain.exponentialRampToValueAtTime(
            0.001,
            audioContext.currentTime + 0.12
        );

        oscillator.start();
        oscillator.stop(audioContext.currentTime + 0.12);

    } catch (error) {
        console.warn("Ses oynatılamadı:", error);
    }
}



function getPieceImage(piece) {
    if (!piece) return "";

    const color = piece.color;
    const type = piece.type;

    return `pieces/${pieceImages[color][type]}`;
}



function renderBoard() {
    boardElement.innerHTML = "";

    const board = game.board();

    const files = ["a", "b", "c", "d", "e", "f", "g", "h"];

    for (let row = 0; row < 8; row++) {

        for (let col = 0; col < 8; col++) {

            const squareName = files[col] + (8 - row);

            const square = document.createElement("div");

            const isLight = (row + col) % 2 === 0;

            square.className =
                `square ${isLight ? "light" : "dark"}`;

            square.dataset.square = squareName;

    

            if (
                lastMove &&
                (
                    lastMove.from === squareName ||
                    lastMove.to === squareName
                )
            ) {
                square.classList.add("last-move");
            }


            if (selectedSquare === squareName) {
                square.classList.add("selected");
            }

            

            const move = possibleMoves.find(
                item => item.to === squareName
            );

            if (move) {
                if (move.captured) {
                    square.classList.add("legal-capture");
                } else {
                    square.classList.add("legal-move");
                }
            }

            
            const piece = board[row][col];

            if (piece) {

                const image = document.createElement("img");

                image.src = getPieceImage(piece);

                image.alt =
                    piece.color === "w"
                        ? "Beyaz taş"
                        : "Siyah taş";

                image.className = "piece-image";

                image.draggable = false;

                image.onerror = () => {
                    image.alt = "Taş görseli yüklenemedi";
                    image.style.opacity = "0";
                    console.error("Taş görseli bulunamadı:", image.src);
                };

                square.appendChild(image);
            }

    

            if (col === 0) {
                const rank = document.createElement("span");

                rank.className =
                    "square-coordinate coordinate-rank";

                rank.textContent = 8 - row;

                square.appendChild(rank);
            }

            if (row === 7) {
                const file = document.createElement("span");

                file.className =
                    "square-coordinate coordinate-file";

                file.textContent = files[col];

                square.appendChild(file);
            }

            square.addEventListener("click", () => {
                handleSquareClick(squareName);
            });

            boardElement.appendChild(square);
        }
    }

    updatePlayerInfo();
}



function handleSquareClick(square) {

    if (thinking || pendingPromotion || game.isGameOver()) {
        return;
    }



    if (
        mode === "computer" &&
        game.turn() === computerColor
    ) {
        return;
    }

    const piece = game.get(square);



    if (!selectedSquare) {

        if (piece && piece.color === game.turn()) {
            selectSquare(square);
        }

        return;
    }


    if (selectedSquare === square) {
        clearSelection();
        return;
    }

    // Kendi taşına basıldıysa yeni taşı seç

    if (piece && piece.color === game.turn()) {
        selectSquare(square);
        return;
    }


    const moves = possibleMoves.filter(
        move => move.to === square
    );

    if (moves.length === 0) {
        clearSelection();
        return;
    }

    // Terfi kontrolü

    if (moves.some(move => move.promotion)) {
        showPromotionPicker(moves);
        return;
    }

    makeMove(selectedSquare, square);
}



function selectSquare(square) {

    selectedSquare = square;

    possibleMoves = game.moves({
        square,
        verbose: true
    });

    renderBoard();
}

function clearSelection() {

    selectedSquare = null;
    possibleMoves = [];

    renderBoard();
}



function makeMove(from, to, promotion = "q") {

    try {

        const move = game.move({
            from,
            to,
            promotion
        });

        if (!move) return;

        lastMove = {
            from: move.from,
            to: move.to
        };

        selectedSquare = null;
        possibleMoves = [];
        pendingPromotion = null;

        promotionPicker.classList.add("hidden");

        playMoveSound(!!move.captured);

        updateHistory();
        renderBoard();
        updateGameStatus();

        gameStarted = true;

        updateSidebar();

        if (
            mode === "computer" &&
            !game.isGameOver() &&
            game.turn() === computerColor
        ) {
            computerMove();
        }

    } catch (error) {
        console.error("Hamle hatası:", error);
    }
}



function showPromotionPicker(moves) {

    pendingPromotion = moves;

    promotionOptions.innerHTML = "";

    const pieceNames = {
        q: "Vezir",
        r: "Kale",
        b: "Fil",
        n: "At"
    };

    moves.forEach(move => {

        const button = document.createElement("button");

        const image = document.createElement("img");

        const color = game.turn();

        image.src = getPieceImage({
            color,
            type: move.promotion
        });

        image.alt = pieceNames[move.promotion];

        button.appendChild(image);

        button.title = pieceNames[move.promotion];

        button.addEventListener("click", () => {

            makeMove(
                move.from,
                move.to,
                move.promotion
            );

        });

        promotionOptions.appendChild(button);
    });

    promotionPicker.classList.remove("hidden");
}



function updateHistory() {

    const history = game.history();

    historyElement.innerHTML = "";

    if (history.length === 0) {
        historyElement.textContent =
            "Henüz hamle yapılmadı.";

        return;
    }

    for (let i = 0; i < history.length; i += 2) {

        const row = document.createElement("div");

        row.className = "history-row";

        const number = document.createElement("span");

        number.textContent = `${Math.floor(i / 2) + 1}.`;

        const white = document.createElement("span");

        white.textContent = history[i] || "";

        const black = document.createElement("span");

        black.textContent = history[i + 1] || "";

        row.append(number, white, black);

        historyElement.appendChild(row);
    }

    historyElement.scrollTop = historyElement.scrollHeight;
}


function updateGameStatus() {

    let message = "";

    if (game.isCheckmate()) {

        message =
            "ŞAH MAT! " +
            (game.turn() === "w" ? "Siyah" : "Beyaz") +
            " kazandı!";

    } else if (game.isDraw()) {

        message = "Oyun berabere bitti.";

    } else if (game.isCheck()) {

        message =
            (game.turn() === "w" ? "Beyaz" : "Siyah") +
            " şah altında!";

    } else {

        message =
            (game.turn() === "w" ? "Beyaz" : "Siyah") +
            " oynuyor.";
    }

    if (thinking) {
        message = "Bilgisayar düşünüyor...";
    }

    statusElement.textContent = message;
}


function updatePlayerInfo() {

    const whiteTurn = document.getElementById("white-turn");
    const blackTurn = document.getElementById("black-turn");

    whiteTurn.classList.toggle(
        "active",
        game.turn() === "w" && !game.isGameOver()
    );

    blackTurn.classList.toggle(
        "active",
        game.turn() === "b" && !game.isGameOver()
    );

    document.getElementById("white-player").textContent =
        mode === "computer" && computerColor === "w"
            ? "Bilgisayar"
            : "Beyaz";

    document.getElementById("black-player").textContent =
        mode === "computer" && computerColor === "b"
            ? "Bilgisayar"
            : "Siyah";

    document.getElementById("white-description").textContent =
        mode === "computer" && computerColor === "w"
            ? "Yapay zekâ"
            : "Oyuncu 1";

    document.getElementById("black-description").textContent =
        mode === "computer" && computerColor === "b"
            ? "Yapay zekâ"
            : "Oyuncu 2";
}



function restartGame() {

    game.reset();

    selectedSquare = null;
    possibleMoves = [];
    lastMove = null;
    pendingPromotion = null;
    thinking = false;

    promotionPicker.classList.add("hidden");

    gameStarted = false;

    updateHistory();
    renderBoard();
    updateGameStatus();
    updateSidebar();

    if (
        mode === "computer" &&
        computerColor === "w"
    ) {
        computerMove();
    }
}



function undoMove() {

    if (thinking) return;

    if (game.history().length === 0) return;

    if (mode === "computer") {

        game.undo();

 

        if (game.history().length > 0) {
            game.undo();
        }

    } else {

        game.undo();
    }

    selectedSquare = null;
    possibleMoves = [];
    lastMove = null;
    pendingPromotion = null;

    promotionPicker.classList.add("hidden");

    const history = game.history({ verbose: true });

    if (history.length > 0) {
        const last = history[history.length - 1];

        lastMove = {
            from: last.from,
            to: last.to
        };
    }

    gameStarted = game.history().length > 0;

    updateHistory();
    renderBoard();
    updateGameStatus();
    updateSidebar();
}



function updateSidebar() {

    sidebar.classList.toggle("game-started", gameStarted);

    document.getElementById("computer-mode").style.display =
        mode === "computer" && !gameStarted ? "" : "none";

    document.getElementById("difficulty").style.display =
        mode === "computer" && !gameStarted ? "" : "none";

    document.getElementById("local-mode").style.display =
        gameStarted ? "none" : "";

    undoButton.disabled = game.history().length === 0;
}



modeButtons.forEach(button => {

    button.addEventListener("click", () => {

        mode = button.dataset.mode;

        modeButtons.forEach(item => {
            item.classList.remove("active");
        });

        button.classList.add("active");

        restartGame();
    });
});

computerColorSelect.addEventListener("change", () => {

    computerColor = computerColorSelect.value;

    restartGame();
});

difficultySelect.addEventListener("change", () => {

    difficulty = difficultySelect.value;

    restartGame();
});



const pieceValues = {
    p: 100,
    n: 320,
    b: 330,
    r: 500,
    q: 900,
    k: 20000
};

function evaluateBoard() {

    const board = game.board();

    let score = 0;

    for (let row = 0; row < 8; row++) {

        for (let col = 0; col < 8; col++) {

            const piece = board[row][col];

            if (!piece) continue;

            let value = pieceValues[piece.type];

            // Merkez karelere küçük bir bonus

            if (
                (row >= 2 && row <= 5) &&
                (col >= 2 && col <= 5)
            ) {
                value += 10;
            }

            score += piece.color === "w"
                ? value
                : -value;
        }
    }

    return score;
}

function minimax(depth, alpha, beta, maximizing) {

    if (depth === 0 || game.isGameOver()) {
        return evaluateBoard();
    }

    const moves = game.moves();

    if (maximizing) {

        let best = -Infinity;

        for (const move of moves) {

            game.move(move);

            const score = minimax(
                depth - 1,
                alpha,
                beta,
                false
            );

            game.undo();

            best = Math.max(best, score);

            alpha = Math.max(alpha, score);

            if (beta <= alpha) break;
        }

        return best;

    } else {

        let best = Infinity;

        for (const move of moves) {

            game.move(move);

            const score = minimax(
                depth - 1,
                alpha,
                beta,
                true
            );

            game.undo();

            best = Math.min(best, score);

            beta = Math.min(beta, score);

            if (beta <= alpha) break;
        }

        return best;
    }
}

function chooseComputerMove() {

    const moves = game.moves();

    if (moves.length === 0) return null;

    const depth = {
        easy: 1,
        medium: 2,
        hard: 3
    }[difficulty];

    let bestMove = null;

    let bestScore =
        game.turn() === "w"
            ? -Infinity
            : Infinity;

    const maximizing = game.turn() === "w";


    if (difficulty === "easy" && Math.random() < 0.35) {
        return moves[Math.floor(Math.random() * moves.length)];
    }

 

    const shuffled = [...moves].sort(
        () => Math.random() - 0.5
    );

    for (const move of shuffled) {

        game.move(move);

        const score = minimax(
            depth - 1,
            -Infinity,
            Infinity,
            !maximizing
        );

        game.undo();

        if (maximizing && score > bestScore) {
            bestScore = score;
            bestMove = move;
        }

        if (!maximizing && score < bestScore) {
            bestScore = score;
            bestMove = move;
        }
    }

    return bestMove;
}

function computerMove() {

    if (game.isGameOver()) return;

    thinking = true;

    updateGameStatus();
    updatePlayerInfo();

    

    setTimeout(() => {

        const move = chooseComputerMove();

        thinking = false;

        if (!move) {
            updateGameStatus();
            return;
        }

        makeMove(
            move.slice(0, 2),
            move.slice(2, 4),
            move.length > 4 ? move[4] : "q"
        );

    }, 150);
}



restartButton.addEventListener("click", restartGame);

undoButton.addEventListener("click", undoMove);



updateHistory();
renderBoard();
updateGameStatus();
updateSidebar();

console.log("THE_SENN CHESS hazır!");