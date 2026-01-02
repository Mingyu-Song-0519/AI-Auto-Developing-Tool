class DrawingBoard {
    constructor() {
        this.canvas = document.getElementById('drawingCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.isDrawing = false;
        this.brushSize = 5;
        this.leftClickColor = '#000000';
        this.rightClickColor = '#ff0000';
        this.activeButton = null;
        this.history = [];
        this.historyStep = -1;
        this.maxHistory = 50;

        this.init();
        this.setupEventListeners();
    }

    init() {
        this.resizeCanvas(800, 600);
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.saveState();
    }

    resizeCanvas(width, height) {
        const maxWidth = 4000;
        const maxHeight = 4000;
        const minWidth = 100;
        const minHeight = 100;
        
        width = Math.min(Math.max(parseInt(width) || 800, minWidth), maxWidth);
        height = Math.min(Math.max(parseInt(height) || 600, minHeight), maxHeight);
        
        const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
        this.canvas.width = width;
        this.canvas.height = height;
        this.ctx.fillStyle = 'white';
        this.ctx.fillRect(0, 0, width, height);
        this.ctx.putImageData(imageData, 0, 0);
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
    }

    setupEventListeners() {
        this.canvas.addEventListener('mousedown', (e) => this.startDrawing(e));
        this.canvas.addEventListener('mousemove', (e) => this.draw(e));
        this.canvas.addEventListener('mouseup', () => this.stopDrawing());
        this.canvas.addEventListener('mouseout', () => this.stopDrawing());
        this.canvas.addEventListener('contextmenu', (e) => this.handleContextMenu(e));

        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            const mouseEvent = new MouseEvent('mousedown', {
                clientX: touch.clientX,
                clientY: touch.clientY
            });
            this.canvas.dispatchEvent(mouseEvent);
        }, { passive: false });

        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            const mouseEvent = new MouseEvent('mousemove', {
                clientX: touch.clientX,
                clientY: touch.clientY
            });
            this.canvas.dispatchEvent(mouseEvent);
        }, { passive: false });

        this.canvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            const mouseEvent = new MouseEvent('mouseup', {});
            this.canvas.dispatchEvent(mouseEvent);
        }, { passive: false });

        const brushSizeInput = document.getElementById('brushSize');
        const brushSizeValue = document.getElementById('brushSizeValue');
        if (brushSizeInput && brushSizeValue) {
            brushSizeInput.addEventListener('input', (e) => {
                const size = parseInt(e.target.value);
                if (size >= 1 && size <= 100) {
                    this.brushSize = size;
                    brushSizeValue.textContent = size;
                }
            });
        }

        const leftColorPicker = document.getElementById('leftColorPicker');
        if (leftColorPicker) {
            leftColorPicker.addEventListener('input', (e) => {
                const value = e.target.value;
                if (/^#[0-9A-F]{6}$/i.test(value)) {
                    this.leftClickColor = value;
                }
            });
        }

        const rightColorPicker = document.getElementById('rightColorPicker');
        if (rightColorPicker) {
            rightColorPicker.addEventListener('input', (e) => {
                const value = e.target.value;
                if (/^#[0-9A-F]{6}$/i.test(value)) {
                    this.rightClickColor = value;
                }
            });
        }

        const undoBtn = document.getElementById('undoBtn');
        if (undoBtn) {
            undoBtn.addEventListener('click', () => this.undo());
        }

        const redoBtn = document.getElementById('redoBtn');
        if (redoBtn) {
            redoBtn.addEventListener('click', () => this.redo());
        }

        const clearBtn = document.getElementById('clearBtn');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => this.clearCanvas());
        }

        const resizeBtn = document.getElementById('resizeBtn');
        if (resizeBtn) {
            resizeBtn.addEventListener('click', () => {
                const widthInput = document.getElementById('canvasWidth');
                const heightInput = document.getElementById('canvasHeight');
                if (widthInput && heightInput) {
                    const width = parseInt(widthInput.value);
                    const height = parseInt(heightInput.value);
                    this.resizeCanvas(width, height);
                    this.saveState();
                }
            });
        }

        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'z') {
                e.preventDefault();
                this.undo();
            }
            if (e.ctrlKey && e.key === 'y') {
                e.preventDefault();
                this.redo();
            }
        });

        this.updateButtons();
    }

    getMousePos(e) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY
        };
    }

    startDrawing(e) {
        this.isDrawing = true;
        this.activeButton = e.button;
        const pos = this.getMousePos(e);
        this.ctx.beginPath();
        this.ctx.moveTo(pos.x, pos.y);
    }

    draw(e) {
        if (!this.isDrawing) return;

        const pos = this.getMousePos(e);
        this.ctx.strokeStyle = this.activeButton === 2 ? this.rightClickColor : this.leftClickColor;
        this.ctx.lineWidth = this.brushSize;
        this.ctx.lineTo(pos.x, pos.y);
        this.ctx.stroke();
    }

    stopDrawing() {
        if (!this.isDrawing) return;
        this.isDrawing = false;
        this.activeButton = null;
        this.ctx.closePath();
        this.saveState();
    }

    handleContextMenu(e) {
        e.preventDefault();
    }

    saveState() {
        this.historyStep++;

        if (this.historyStep < this.history.length) {
            this.history.length = this.historyStep;
        }

        this.history.push(this.canvas.toDataURL());

        if (this.history.length > this.maxHistory) {
            this.history.shift();
            this.historyStep--;
        }

        this.updateButtons();
    }

    undo() {
        if (this.historyStep > 0) {
            this.historyStep--;
            this.restoreState(this.history[this.historyStep]);
            this.updateButtons();
        }
    }

    redo() {
        if (this.historyStep < this.history.length - 1) {
            this.historyStep++;
            this.restoreState(this.history[this.historyStep]);
            this.updateButtons();
        }
    }

    restoreState(dataUrl) {
        if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) {
            console.error('Invalid data URL for canvas state');
            return;
        }

        const img = new Image();
        img.onload = () => {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            this.ctx.drawImage(img, 0, 0);
        };
        img.onerror = () => {
            console.error('Failed to restore canvas state');
        };
        img.src = dataUrl;
    }

    clearCanvas() {
        if (confirm('Clear the entire canvas? This action cannot be undone.')) {
            this.ctx.fillStyle = 'white';
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            this.saveState();
        }
    }

    updateButtons() {
        const undoBtn = document.getElementById('undoBtn');
        const redoBtn = document.getElementById('redoBtn');

        if (undoBtn) {
            undoBtn.disabled = this.historyStep <= 0;
        }
        if (redoBtn) {
            redoBtn.disabled = this.historyStep >= this.history.length - 1;
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new DrawingBoard();
});