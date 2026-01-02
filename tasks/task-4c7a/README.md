# Tetris Game

A fully-featured Tetris game implementation with HTML5 Canvas and JavaScript.

## Features

### Basic Features
- 7 classic Tetromino blocks (I, O, T, S, Z, J, L)
- Smooth rotation, movement, and falling mechanics
- Line clearing with score tracking
- Game over detection when blocks reach the top

### Advanced Features
- **Level System**: Difficulty increases every 10 lines cleared
- **Next Block Preview**: See what's coming next
- **Hold Function**: Save a piece for later use (C key)
- **Hard Drop**: Instantly drop piece to bottom (Space key)
- **Ghost Piece**: Semi-transparent preview of landing position
- **Save/Load Game**: Save your progress and continue later
- **Leaderboard**: Top 10 high scores saved locally
- **Pause Function**: Pause/resume gameplay (P key)

## Controls

- **Arrow Left/Right**: Move piece horizontally
- **Arrow Up**: Rotate piece clockwise
- **Arrow Down**: Soft drop (move down faster)
- **Space**: Hard drop (instant drop)
- **C**: Hold current piece
- **P**: Pause/Resume game

## Game Over Logic

The game ends when:
- A new piece spawns at the top of the board
- The spawn position is already occupied by existing blocks
- This triggers the game over screen with final score and restart option

## How to Play

1. Open `index.html` in a web browser
2. Use keyboard controls to move and rotate pieces
3. Complete horizontal lines to clear them and score points
4. Game speed increases with each level
5. Try to achieve the highest score!

## Scoring System

- 1 line: 100 points × level
- 2 lines: 300 points × level
- 3 lines: 500 points × level
- 4 lines (Tetris): 800 points × level

## Technical Implementation

- **Framework**: Vanilla JavaScript with HTML5 Canvas
- **Architecture**: Object-oriented design with single Game class
- **State Management**: Local storage for save/load and leaderboard
- **Rendering**: Canvas 2D context with animation frame loop
- **Responsive**: Adapts to different screen sizes

## Files Structure

- `index.html` - Main HTML structure
- `styles.css` - Complete styling and responsive design
- `game.js` - Full game logic and mechanics
- `README.md` - Documentation

## Browser Compatibility

Works on all modern browsers that support:
- HTML5 Canvas
- ES6 JavaScript
- Local Storage

## Local Storage Usage

- Game saves: Stored under `tetrisGameState`
- Leaderboard: Stored under `tetrisLeaderboard`

Enjoy playing!
