// Canvas setup
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

// Set canvas size
function setCanvasSize() {
    const container = document.querySelector('.canvas-wrapper');
    if (!container) return;
    
    const maxWidth = container.clientWidth - 40;
    const maxHeight = 500;

    canvas.width = Math.min(800, maxWidth);
    canvas.height = maxHeight;

    // Fill with white background
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}

setCanvasSize();
window.addEventListener('resize', setCanvasSize);

// Drawing state
let isDrawing = false;
let currentTool = 'pen';
let currentColor = '#000000';
let brushSize = 5;
let lastX = 0;
let lastY = 0;

// Tool buttons
const penBtn = document.getElementById('pen-btn');
const eraserBtn = document.getElementById('eraser-btn');
const clearBtn = document.getElementById('clear-btn');
const saveBtn = document.getElementById('save-btn');
const colorPicker = document.getElementById('color-picker');
const brushSizeInput = document.getElementById('brush-size');
const brushSizeValue = document.getElementById('brush-size-value');

// Set active tool
function setActiveTool(tool) {
    currentTool = tool;

    // Update button states
    if (penBtn) penBtn.classList.remove('active');
    if (eraserBtn) eraserBtn.classList.remove('active');

    if (tool === 'pen' && penBtn) {
        penBtn.classList.add('active');
    } else if (tool === 'eraser' && eraserBtn) {
        eraserBtn.classList.add('active');
    }
}

// Tool event listeners
if (penBtn) {
    penBtn.addEventListener('click', () => setActiveTool('pen'));
}

if (eraserBtn) {
    eraserBtn.addEventListener('click', () => setActiveTool('eraser'));
}

if (colorPicker) {
    colorPicker.addEventListener('input', (e) => {
        currentColor = e.target.value;
        if (currentTool === 'eraser') {
            setActiveTool('pen');
        }
    });
}

if (brushSizeInput) {
    brushSizeInput.addEventListener('input', (e) => {
        const value = parseInt(e.target.value, 10);
        if (!isNaN(value) && value > 0 && value <= 100) {
            brushSize = value;
            if (brushSizeValue) {
                brushSizeValue.textContent = brushSize;
            }
        }
    });
}

if (clearBtn) {
    clearBtn.addEventListener('click', () => {
        if (confirm('캔버스를 전체 지우시겠습니까?')) {
            ctx.fillStyle = 'white';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
    });
}

if (saveBtn) {
    saveBtn.addEventListener('click', () => {
        const link = document.createElement('a');
        const timestamp = Date.now();
        link.download = `drawing-${timestamp}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    });
}

// Get mouse position relative to canvas
function getMousePos(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
    };
}

// Get touch position relative to canvas
function getTouchPos(e) {
    if (!e.touches || e.touches.length === 0) return null;
    
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const touch = e.touches[0];

    return {
        x: (touch.clientX - rect.left) * scaleX,
        y: (touch.clientY - rect.top) * scaleY
    };
}

// Drawing function
function draw(x, y) {
    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(x, y);

    if (currentTool === 'pen') {
        ctx.strokeStyle = currentColor;
        ctx.lineWidth = brushSize;
    } else if (currentTool === 'eraser') {
        ctx.strokeStyle = 'white';
        ctx.lineWidth = brushSize * 2;
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    lastX = x;
    lastY = y;
}

// Mouse events
canvas.addEventListener('mousedown', (e) => {
    isDrawing = true;
    const pos = getMousePos(e);
    lastX = pos.x;
    lastY = pos.y;
});

canvas.addEventListener('mousemove', (e) => {
    if (!isDrawing) return;
    const pos = getMousePos(e);
    draw(pos.x, pos.y);
});

canvas.addEventListener('mouseup', () => {
    isDrawing = false;
});

canvas.addEventListener('mouseleave', () => {
    isDrawing = false;
});

// Touch events for mobile support
canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    isDrawing = true;
    const pos = getTouchPos(e);
    if (pos) {
        lastX = pos.x;
        lastY = pos.y;
    }
});

canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (!isDrawing) return;
    const pos = getTouchPos(e);
    if (pos) {
        draw(pos.x, pos.y);
    }
});

canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    isDrawing = false;
});

canvas.addEventListener('touchcancel', (e) => {
    e.preventDefault();
    isDrawing = false;
});

// Prevent scrolling when touching the canvas
document.body.addEventListener('touchstart', (e) => {
    if (e.target === canvas) {
        e.preventDefault();
    }
}, { passive: false });

document.body.addEventListener('touchend', (e) => {
    if (e.target === canvas) {
        e.preventDefault();
    }
}, { passive: false });

document.body.addEventListener('touchmove', (e) => {
    if (e.target === canvas) {
        e.preventDefault();
    }
}, { passive: false });