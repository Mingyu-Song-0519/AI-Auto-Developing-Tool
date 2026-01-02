// Game Configuration
const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;
const COLORS = [
    '#000000',
    '#00ffff', // I - Cyan
    '#ffff00', // O - Yellow
    '#800080', // T - Purple
    '#00ff00', // S - Green
    '#ff0000', // Z - Red
    '#0000ff', // J - Blue
    '#ffa500'  // L - Orange
];

// Tetromino Shapes
const SHAPES = [
    [], // Empty
    [[1,1,1,1]], // I
    [[2,2],[2,2]], // O
    [[0,3,0],[3,3,3]], // T
    [[0,4,4],[4,4,0]], // S
    [[5,5,0],[0,5,5]], // Z
    [[6,0,0],[6,6,6]], // J
    [[0,0,7],[7,7,7]]  // L
];

// Game State
class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.nextCanvas = document.getElementById('nextCanvas');
        this.nextCtx = this.nextCanvas.getContext('2d');
        this.holdCanvas = document.getElementById('holdCanvas');
        this.holdCtx = this.holdCanvas.getContext('2d');

        this.board = this.createBoard();
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.gameOver = false;
        this.paused = false;
        this.canHold = true;

        this.currentPiece = null;
        this.nextPiece = null;
        this.holdPiece = null;

        this.dropCounter = 0;
        this.dropInterval = 1000;
        this.lastTime = 0;

        this.init();
    }

    createBoard() {
        return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    }

    init() {
        this.nextPiece = this.createPiece();
        this.spawnPiece();
        this.updateDisplay();
        this.draw();
        this.setupControls();
        this.loadLeaderboard();
    }

    createPiece() {
        const type = Math.floor(Math.random() * 7) + 1;
        return {
            shape: SHAPES[type].map(row => [...row]),
            color: type,
            x: Math.floor(COLS / 2) - Math.floor(SHAPES[type][0].length / 2),
            y: 0
        };
    }

    spawnPiece() {
        this.currentPiece = this.nextPiece;
        this.nextPiece = this.createPiece();
        this.canHold = true;

        // Check game over condition: if new piece collides at spawn position
        if (this.checkCollision(this.currentPiece)) {
            this.endGame();
        }

        this.drawNext();
    }

    checkCollision(piece, offsetX = 0, offsetY = 0) {
        for (let y = 0; y < piece.shape.length; y++) {
            for (let x = 0; x < piece.shape[y].length; x++) {
                if (piece.shape[y][x]) {
                    const newX = piece.x + x + offsetX;
                    const newY = piece.y + y + offsetY;

                    if (newX < 0 || newX >= COLS || newY >= ROWS) {
                        return true;
                    }

                    if (newY >= 0 && this.board[newY][newX]) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    move(dir) {
        if (this.gameOver || this.paused) return;

        if (!this.checkCollision(this.currentPiece, dir, 0)) {
            this.currentPiece.x += dir;
            this.draw();
        }
    }

    rotate() {
        if (this.gameOver || this.paused) return;

        const piece = this.currentPiece;
        const originalShape = piece.shape;

        // Rotate clockwise
        piece.shape = piece.shape[0].map((_, i) =>
            piece.shape.map(row => row[i]).reverse()
        );

        // Wall kick
        let offset = 0;
        if (this.checkCollision(piece)) {
            offset = piece.x > COLS / 2 ? -1 : 1;
            piece.x += offset;
            if (this.checkCollision(piece)) {
                piece.x += offset;
                if (this.checkCollision(piece)) {
                    piece.shape = originalShape;
                    piece.x -= offset * 2;
                }
            }
        }

        this.draw();
    }

    drop() {
        if (this.gameOver || this.paused) return;

        if (!this.checkCollision(this.currentPiece, 0, 1)) {
            this.currentPiece.y++;
            this.dropCounter = 0;
        } else {
            this.merge();
            this.clearLines();
            this.spawnPiece();
        }
        this.draw();
    }

    hardDrop() {
        if (this.gameOver || this.paused) return;

        while (!this.checkCollision(this.currentPiece, 0, 1)) {
            this.currentPiece.y++;
        }
        this.merge();
        this.clearLines();
        this.spawnPiece();
        this.draw();
    }

    hold() {
        if (this.gameOver || this.paused || !this.canHold) return;

        if (!this.holdPiece) {
            this.holdPiece = this.currentPiece;
            this.spawnPiece();
        } else {
            const temp = this.holdPiece;
            this.holdPiece = this.currentPiece;
            this.currentPiece = temp;
            this.currentPiece.x = Math.floor(COLS / 2) - Math.floor(this.currentPiece.shape[0].length / 2);
            this.currentPiece.y = 0;
        }

        this.canHold = false;
        this.drawHold();
        this.draw();
    }

    merge() {
        const piece = this.currentPiece;
        for (let y = 0; y < piece.shape.length; y++) {
            for (let x = 0; x < piece.shape[y].length; x++) {
                if (piece.shape[y][x]) {
                    const boardY = piece.y + y;
                    const boardX = piece.x + x;
                    if (boardY >= 0 && boardY < ROWS && boardX >= 0 && boardX < COLS) {
                        this.board[boardY][boardX] = piece.color;
                    }
                }
            }
        }
    }

    clearLines() {
        let linesCleared = 0;

        for (let y = ROWS - 1; y >= 0; y--) {
            if (this.board[y].every(cell => cell !== 0)) {
                this.board.splice(y, 1);
                this.board.unshift(Array(COLS).fill(0));
                linesCleared++;
                y++;
            }
        }

        if (linesCleared > 0) {
            this.lines += linesCleared;
            const points = [0, 100, 300, 500, 800];
            this.score += points[Math.min(linesCleared, points.length - 1)] * this.level;
            this.level = Math.floor(this.lines / 10) + 1;
            this.dropInterval = Math.max(100, 1000 - (this.level - 1) * 100);
            this.updateDisplay();
        }
    }

    draw() {
        // Clear canvas
        this.ctx.fillStyle = '#1a1a2e';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw board
        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                if (this.board[y][x]) {
                    this.drawBlock(x, y, this.board[y][x], this.ctx);
                }
            }
        }

        // Draw current piece
        if (this.currentPiece) {
            const piece = this.currentPiece;
            for (let y = 0; y < piece.shape.length; y++) {
                for (let x = 0; x < piece.shape[y].length; x++) {
                    if (piece.shape[y][x]) {
                        this.drawBlock(piece.x + x, piece.y + y, piece.color, this.ctx);
                    }
                }
            }

            // Draw ghost piece
            this.drawGhost();
        }

        // Draw grid
        this.drawGrid();
    }

    drawGhost() {
        const piece = this.currentPiece;
        let ghostY = piece.y;

        while (!this.checkCollision({ ...piece, y: ghostY }, 0, 1)) {
            ghostY++;
        }

        this.ctx.globalAlpha = 0.3;
        for (let y = 0; y < piece.shape.length; y++) {
            for (let x = 0; x < piece.shape[y].length; x++) {
                if (piece.shape[y][x]) {
                    this.drawBlock(piece.x + x, ghostY + y, piece.color, this.ctx);
                }
            }
        }
        this.ctx.globalAlpha = 1.0;
    }

    drawBlock(x, y, color, context) {
        const px = x * BLOCK_SIZE;
        const py = y * BLOCK_SIZE;

        context.fillStyle = COLORS[color];
        context.fillRect(px, py, BLOCK_SIZE, BLOCK_SIZE);

        // Border
        context.strokeStyle = 'rgba(0, 0, 0, 0.5)';
        context.lineWidth = 2;
        context.strokeRect(px, py, BLOCK_SIZE, BLOCK_SIZE);

        // Highlight
        context.fillStyle = 'rgba(255, 255, 255, 0.2)';
        context.fillRect(px + 2, py + 2, BLOCK_SIZE - 4, BLOCK_SIZE / 3);
    }

    drawGrid() {
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        this.ctx.lineWidth = 1;

        for (let x = 0; x <= COLS; x++) {
            this.ctx.beginPath();
            this.ctx.moveTo(x * BLOCK_SIZE, 0);
            this.ctx.lineTo(x * BLOCK_SIZE, ROWS * BLOCK_SIZE);
            this.ctx.stroke();
        }

        for (let y = 0; y <= ROWS; y++) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y * BLOCK_SIZE);
            this.ctx.lineTo(COLS * BLOCK_SIZE, y * BLOCK_SIZE);
            this.ctx.stroke();
        }
    }

    drawNext() {
        this.nextCtx.fillStyle = '#1a1a2e';
        this.nextCtx.fillRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);

        if (this.nextPiece) {
            const piece = this.nextPiece;
            const offsetX = (4 - piece.shape[0].length) / 2;
            const offsetY = (4 - piece.shape.length) / 2;

            for (let y = 0; y < piece.shape.length; y++) {
                for (let x = 0; x < piece.shape[y].length; x++) {
                    if (piece.shape[y][x]) {
                        this.drawBlock(offsetX + x, offsetY + y, piece.color, this.nextCtx);
                    }
                }
            }
        }
    }

    drawHold() {
        this.holdCtx.fillStyle = '#1a1a2e';
        this.holdCtx.fillRect(0, 0, this.holdCanvas.width, this.holdCanvas.height);

        if (this.holdPiece) {
            const piece = this.holdPiece;
            const offsetX = (4 - piece.shape[0].length) / 2;
            const offsetY = (4 - piece.shape.length) / 2;

            for (let y = 0; y < piece.shape.length; y++) {
                for (let x = 0; x < piece.shape[y].length; x++) {
                    if (piece.shape[y][x]) {
                        this.drawBlock(offsetX + x, offsetY + y, piece.color, this.holdCtx);
                    }
                }
            }
        }
    }

    updateDisplay() {
        const scoreElement = document.getElementById('score');
        const levelElement = document.getElementById('level');
        const linesElement = document.getElementById('lines');
        
        if (scoreElement) scoreElement.textContent = this.score;
        if (levelElement) levelElement.textContent = this.level;
        if (linesElement) linesElement.textContent = this.lines;
    }

    endGame() {
        this.gameOver = true;
        const finalScoreElement = document.getElementById('finalScore');
        const gameOverElement = document.getElementById('gameOver');
        
        if (finalScoreElement) finalScoreElement.textContent = this.score;
        if (gameOverElement) gameOverElement.classList.remove('hidden');
        
        this.saveToLeaderboard();
    }

    restart() {
        this.board = this.createBoard();
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.gameOver = false;
        this.paused = false;
        this.canHold = true;
        this.dropCounter = 0;
        this.dropInterval = 1000;
        this.holdPiece = null;

        const gameOverElement = document.getElementById('gameOver');
        if (gameOverElement) gameOverElement.classList.add('hidden');

        this.nextPiece = this.createPiece();
        this.spawnPiece();
        this.updateDisplay();
        this.drawHold();
        this.draw();
    }

    togglePause() {
        if (this.gameOver) return;
        this.paused = !this.paused;
        const pauseBtn = document.getElementById('pauseBtn');
        if (pauseBtn) pauseBtn.textContent = this.paused ? 'Resume' : 'Pause';
    }

    saveGame() {
        try {
            const gameState = {
                board: this.board,
                score: this.score,
                lines: this.lines,
                level: this.level,
                currentPiece: this.currentPiece,
                nextPiece: this.nextPiece,
                holdPiece: this.holdPiece,
                canHold: this.canHold
            };
            localStorage.setItem('tetrisGameState', JSON.stringify(gameState));
            alert('Game saved!');
        } catch (e) {
            alert('Failed to save game. Storage may be full.');
        }
    }

    loadGame() {
        try {
            const savedState = localStorage.getItem('tetrisGameState');
            if (!savedState) {
                alert('No saved game found!');
                return;
            }

            const gameState = JSON.parse(savedState);
            this.board = gameState.board;
            this.score = gameState.score;
            this.lines = gameState.lines;
            this.level = gameState.level;
            this.currentPiece = gameState.currentPiece;
            this.nextPiece = gameState.nextPiece;
            this.holdPiece = gameState.holdPiece;
            this.canHold = gameState.canHold;
            this.gameOver = false;
            this.paused = false;
            this.dropInterval = Math.max(100, 1000 - (this.level - 1) * 100);

            const gameOverElement = document.getElementById('gameOver');
            if (gameOverElement) gameOverElement.classList.add('hidden');

            this.updateDisplay();
            this.drawNext();
            this.drawHold();
            this.draw();

            alert('Game loaded!');
        } catch (e) {
            alert('Failed to load game. Save data may be corrupted.');
        }
    }

    saveToLeaderboard() {
        try {
            const leaderboard = JSON.parse(localStorage.getItem('tetrisLeaderboard') || '[]');

            leaderboard.push({
                score: this.score,
                level: this.level,
                date: new Date().toLocaleDateString()
            });

            leaderboard.sort((a, b) => b.score - a.score);
            leaderboard.splice(10);

            localStorage.setItem('tetrisLeaderboard', JSON.stringify(leaderboard));
            this.loadLeaderboard();
        } catch (e) {
            console.error('Failed to save to leaderboard:', e);
        }
    }

    loadLeaderboard() {
        try {
            const leaderboard = JSON.parse(localStorage.getItem('tetrisLeaderboard') || '[]');
            const tbody = document.getElementById('leaderboardBody');
            if (!tbody) return;
            
            tbody.innerHTML = '';

            leaderboard.forEach((entry, index) => {
                const row = tbody.insertRow();
                const cell1 = row.insertCell(0);
                const cell2 = row.insertCell(1);
                const cell3 = row.insertCell(2);
                const cell4 = row.insertCell(3);
                
                cell1.textContent = index + 1;
                cell2.textContent = entry.score;
                cell3.textContent = entry.level;
                cell4.textContent = entry.date;
            });
        } catch (e) {
            console.error('Failed to load leaderboard:', e);
        }
    }

    setupControls() {
        document.addEventListener('keydown', (e) => {
            if (this.gameOver && e.key !== 'Enter') return;

            switch(e.key) {
                case 'ArrowLeft':
                    e.preventDefault();
                    this.move(-1);
                    break;
                case 'ArrowRight':
                    e.preventDefault();
                    this.move(1);
                    break;
                case 'ArrowDown':
                    e.preventDefault();
                    this.drop();
                    break;
                case 'ArrowUp':
                    e.preventDefault();
                    this.rotate();
                    break;
                case ' ':
                    e.preventDefault();
                    this.hardDrop();
                    break;
                case 'c':
                case 'C':
                    e.preventDefault();
                    this.hold();
                    break;
                case 'p':
                case 'P':
                    e.preventDefault();
                    this.togglePause();
                    break;
            }
        });

        const restartBtn = document.getElementById('restartBtn');
        const pauseBtn = document.getElementById('pauseBtn');
        const saveBtn = document.getElementById('saveBtn');
        const loadBtn = document.getElementById('loadBtn');

        if (restartBtn) restartBtn.addEventListener('click', () => this.restart());
        if (pauseBtn) pauseBtn.addEventListener('click', () => this.togglePause());
        if (saveBtn) saveBtn.addEventListener('click', () => this.saveGame());
        if (loadBtn) loadBtn.addEventListener('click', () => this.loadGame());
    }

    update(time = 0) {
        if (this.gameOver) return;

        const deltaTime = time - this.lastTime;
        this.lastTime = time;

        if (!this.paused) {
            this.dropCounter += deltaTime;
            if (this.dropCounter > this.dropInterval) {
                this.drop();
            }
        }

        requestAnimationFrame((t) => this.update(t));
    }
}

// Start game
const game = new Game();
requestAnimationFrame((time) => game.update(time));