import React, { useRef, useEffect, useState } from 'react';

interface Point {
  x: number;
  y: number;
}

const Canvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [leftClickColor, setLeftClickColor] = useState('#000000');
  const [rightClickColor, setRightClickColor] = useState('#ff0000');
  const [activeButton, setActiveButton] = useState<number | null>(null);
  const [lineWidth, setLineWidth] = useState(2);
  const lastPoint = useRef<Point | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    // Initialize canvas
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const drawLine = (start: Point, end: Point, color: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const button = e.button; // 0 = left, 2 = right

    if (button !== 0 && button !== 2) return;

    setIsDrawing(true);
    setActiveButton(button);
    const point = getCoordinates(e);
    lastPoint.current = point;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || lastPoint.current === null || activeButton === null) return;

    const currentPoint = getCoordinates(e);
    const color = activeButton === 0 ? leftClickColor : rightClickColor;

    drawLine(lastPoint.current, currentPoint, color);
    lastPoint.current = currentPoint;
  };

  const handleMouseUp = () => {
    setIsDrawing(false);
    setActiveButton(null);
    lastPoint.current = null;
  };

  const handleMouseLeave = () => {
    setIsDrawing(false);
    setActiveButton(null);
    lastPoint.current = null;
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <h1 style={{ marginBottom: '20px' }}>Drawing Canvas - Dual Color Support</h1>

      <div style={{
        marginBottom: '20px',
        display: 'flex',
        gap: '20px',
        alignItems: 'center',
        flexWrap: 'wrap'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <label htmlFor="leftColor">Left Click Color:</label>
          <input
            id="leftColor"
            type="color"
            value={leftClickColor}
            onChange={(e) => setLeftClickColor(e.target.value)}
            style={{ cursor: 'pointer', width: '50px', height: '30px' }}
          />
          <span style={{ fontSize: '14px', color: '#666' }}>{leftClickColor}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <label htmlFor="rightColor">Right Click Color:</label>
          <input
            id="rightColor"
            type="color"
            value={rightClickColor}
            onChange={(e) => setRightClickColor(e.target.value)}
            style={{ cursor: 'pointer', width: '50px', height: '30px' }}
          />
          <span style={{ fontSize: '14px', color: '#666' }}>{rightClickColor}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <label htmlFor="lineWidth">Line Width:</label>
          <input
            id="lineWidth"
            type="range"
            min="1"
            max="20"
            value={lineWidth}
            onChange={(e) => setLineWidth(Number(e.target.value))}
            style={{ cursor: 'pointer' }}
          />
          <span style={{ fontSize: '14px', color: '#666' }}>{lineWidth}px</span>
        </div>

        <button
          onClick={clearCanvas}
          style={{
            padding: '8px 16px',
            backgroundColor: '#dc3545',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '14px'
          }}
        >
          Clear Canvas
        </button>
      </div>

      <div style={{
        border: '2px solid #333',
        borderRadius: '8px',
        overflow: 'hidden',
        boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
      }}>
        <canvas
          ref={canvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
          onContextMenu={handleContextMenu}
          style={{
            display: 'block',
            width: '100%',
            height: '600px',
            cursor: 'crosshair',
            backgroundColor: '#ffffff'
          }}
        />
      </div>

      <div style={{
        marginTop: '20px',
        padding: '15px',
        backgroundColor: '#f8f9fa',
        borderRadius: '4px',
        fontSize: '14px',
        color: '#666'
      }}>
        <strong>Instructions:</strong>
        <ul style={{ margin: '10px 0', paddingLeft: '20px' }}>
          <li>Use <strong>left mouse button</strong> to draw with the left-click color</li>
          <li>Use <strong>right mouse button</strong> to draw with the right-click color</li>
          <li>Adjust line width using the slider</li>
          <li>Click "Clear Canvas" to start over</li>
        </ul>
      </div>
    </div>
  );
};

export default Canvas;
