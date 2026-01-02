class DrawingApp {
    constructor() {
        this.canvas = document.getElementById('canvas');
        if (!this.canvas) {
            throw new Error('Canvas element not found');
        }
        this.ctx = this.canvas.getContext('2d');
        if (!this.ctx) {
            throw new Error('2D context not supported');
        }

        this.isDrawing = false;
        this.currentTool = 'pen';
        this.currentColor = '#000000';
        this.brushSize = 5;

        this.history = [];
        this.historyStep = -1;

        this.initCanvas();
        this.initEventListeners();
        this.saveState();
    }

    initCanvas() {
        const container = this.canvas.parentElement;
        if (!container) {
            throw new Error('Canvas parent element not found');
        }
        const maxWidth = Math.min(container.clientWidth - 40, 1000);
        const maxHeight = Math.min(window.innerHeight - 300, 600);

        this.canvas.width = maxWidth;
        this.canvas.height = maxHeight;

        this.ctx.fillStyle = 'white';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
    }

    initEventListeners() {
        this.canvas.addEventListener('mousedown', (e) => this.startDrawing(e));
        this.canvas.addEventListener('mousemove', (e) => this.draw(e));
        this.canvas.addEventListener('mouseup', () => this.stopDrawing());
        this.canvas.addEventListener('mouseout', () => this.stopDrawing());

        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            if (!touch) return;
            const mouseEvent = new MouseEvent('mousedown', {
                clientX: touch.clientX,
                clientY: touch.clientY
            });
            this.canvas.dispatchEvent(mouseEvent);
        }, { passive: false });

        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            if (!touch) return;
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

        const penTool = document.getElementById('penTool');
        const eraserTool = document.getElementById('eraserTool');
        const colorPicker = document.getElementById('colorPicker');
        const brushSize = document.getElementById('brushSize');
        const brushSizeValue = document.getElementById('brushSizeValue');
        const undoBtn = document.getElementById('undoBtn');
        const redoBtn = document.getElementById('redoBtn');
        const clearBtn = document.getElementById('clearBtn');
        const saveBtn = document.getElementById('saveBtn');

        if (penTool) penTool.addEventListener('click', () => this.setTool('pen'));
        if (eraserTool) eraserTool.addEventListener('click', () => this.setTool('eraser'));

        if (colorPicker) {
            colorPicker.addEventListener('input', (e) => {
                const target = e.target;
                if (target instanceof HTMLInputElement) {
                    this.currentColor = target.value;
                }
            });
        }

        if (brushSize) {
            brushSize.addEventListener('input', (e) => {
                const target = e.target;
                if (target instanceof HTMLInputElement) {
                    const value = parseInt(target.value, 10);
                    if (!isNaN(value) && value > 0 && value <= 100) {
                        this.brushSize = value;
                        if (brushSizeValue) {
                            brushSizeValue.textContent = String(value);
                        }
                    }
                }
            });
        }

        if (undoBtn) undoBtn.addEventListener('click', () => this.undo());
        if (redoBtn) redoBtn.addEventListener('click', () => this.redo());
        if (clearBtn) clearBtn.addEventListener('click', () => this.clearCanvas());
        if (saveBtn) saveBtn.addEventListener('click', () => this.saveImage());

        window.addEventListener('resize', () => this.handleResize());
    }

    setTool(tool) {
        this.currentTool = tool;

        document.querySelectorAll('.tool-btn').forEach(btn => {
            btn.classList.remove('active');
        });

        const toolElement = document.getElementById(tool === 'pen' ? 'penTool' : 'eraserTool');
        if (toolElement) {
            toolElement.classList.add('active');
        }
    }

    getMousePos(e) {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    }

    startDrawing(e) {
        this.isDrawing = true;
        const pos = this.getMousePos(e);

        this.ctx.beginPath();
        this.ctx.moveTo(pos.x, pos.y);

        if (this.currentTool === 'eraser') {
            this.ctx.strokeStyle = 'white';
        } else {
            this.ctx.strokeStyle = this.currentColor;
        }

        this.ctx.lineWidth = this.brushSize;
    }

    draw(e) {
        if (!this.isDrawing) return;

        const pos = this.getMousePos(e);

        this.ctx.lineTo(pos.x, pos.y);
        this.ctx.stroke();
    }

    stopDrawing() {
        if (!this.isDrawing) return;

        this.isDrawing = false;
        this.ctx.closePath();
        this.saveState();
    }

    saveState() {
        this.historyStep++;

        if (this.historyStep < this.history.length) {
            this.history.length = this.historyStep;
        }

        this.history.push(this.canvas.toDataURL());

        if (this.history.length > 50) {
            this.history.shift();
            this.historyStep--;
        }
    }

    undo() {
        if (this.historyStep > 0) {
            this.historyStep--;
            this.restoreState(this.history[this.historyStep]);
        }
    }

    redo() {
        if (this.historyStep < this.history.length - 1) {
            this.historyStep++;
            this.restoreState(this.history[this.historyStep]);
        }
    }

    restoreState(dataUrl) {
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
        if (confirm('전체 캔버스를 지우시겠습니까?')) {
            this.ctx.fillStyle = 'white';
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            this.saveState();
        }
    }

    saveImage() {
        const link = document.createElement('a');
        const timestamp = Date.now();
        link.download = `drawing_${timestamp}.png`;
        link.href = this.canvas.toDataURL();
        link.click();
    }

    handleResize() {
        const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
        const oldWidth = this.canvas.width;
        const oldHeight = this.canvas.height;

        this.initCanvas();

        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = oldWidth;
        tempCanvas.height = oldHeight;
        const tempCtx = tempCanvas.getContext('2d');
        if (!tempCtx) {
            console.error('Failed to get 2D context for temporary canvas');
            return;
        }
        tempCtx.putImageData(imageData, 0, 0);

        this.ctx.drawImage(tempCanvas, 0, 0);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new DrawingApp();
});