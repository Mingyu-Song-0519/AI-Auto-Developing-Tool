# Dual-Color Drawing Canvas Implementation

## Overview
React Canvas component with dual-color drawing support using left-click and right-click mouse buttons.

## Features Implemented

### 1. Dual Color Support
- **Left Click Color**: Configurable via color picker (default: black #000000)
- **Right Click Color**: Configurable via color picker (default: red #ff0000)

### 2. Mouse Event Handling
- `handleMouseDown`: Detects mouse button (0=left, 2=right) and sets active color
- `handleMouseMove`: Draws with the appropriate color based on active button
- `handleMouseUp`: Stops drawing and resets active button
- `handleMouseLeave`: Handles cursor leaving canvas area
- `handleContextMenu`: Prevents default browser right-click menu with `e.preventDefault()`

### 3. Drawing Controls
- **Line Width Slider**: Adjust brush size from 1-20px
- **Clear Canvas Button**: Reset canvas to blank white background
- **Real-time Color Preview**: Shows hex color values next to pickers

### 4. State Management
- `leftClickColor`: Color for left mouse button (state)
- `rightClickColor`: Color for right mouse button (state)
- `activeButton`: Tracks which button is currently pressed (0 or 2)
- `isDrawing`: Boolean flag for drawing state
- `lastPoint`: Reference to previous point for smooth line drawing

## Technical Implementation

### Key Changes from Single-Color Canvas

#### State
```typescript
const [leftClickColor, setLeftClickColor] = useState('#000000');
const [rightClickColor, setRightClickColor] = useState('#ff0000');
const [activeButton, setActiveButton] = useState<number | null>(null);
```

#### Mouse Button Detection
```typescript
const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
  e.preventDefault();
  const button = e.button; // 0 = left, 2 = right
  if (button !== 0 && button !== 2) return;

  setIsDrawing(true);
  setActiveButton(button);
  // ... rest of logic
};
```

#### Color Selection Logic
```typescript
const color = activeButton === 0 ? leftClickColor : rightClickColor;
drawLine(lastPoint.current, currentPoint, color);
```

#### Context Menu Prevention
```typescript
const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
  e.preventDefault();
};
```

## Usage

1. **Import the component:**
```tsx
import Canvas from './Canvas';
```

2. **Use in your app:**
```tsx
function App() {
  return <Canvas />;
}
```

3. **Drawing:**
   - Left-click and drag to draw with left-click color
   - Right-click and drag to draw with right-click color
   - Change colors using the color pickers
   - Adjust line width with the slider
   - Clear canvas when needed

## Browser Compatibility
- Modern browsers with HTML5 Canvas support
- Mouse events: Chrome, Firefox, Safari, Edge
- Color input: All modern browsers

## Future Enhancements
- Touch support for mobile devices
- Undo/Redo functionality
- Save canvas as image
- Multiple brush shapes
- Eraser tool
