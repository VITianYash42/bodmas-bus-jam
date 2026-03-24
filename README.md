# BODMAS Bus Jam

An interactive educational browser game that teaches BODMAS priority using a Bus Jam-inspired parking-lot puzzle.

## Tech Stack

- PHP (entry point and level configuration)
- HTML
- CSS
- Vanilla JavaScript

## Gameplay Summary

- The equation is pre-built and visible in the equation lane.
- Buses represent operations from the equation.
- You must click buses in strict BODMAS order.
- Buses can only exit to the right if the path is physically clear.
- Incorrect BODMAS clicks and blocked-path clicks are rejected with visual feedback.
- The equation simplifies step-by-step until one final value remains.

## Features

- Hardcoded, designer-controlled levels
- Spatial blocking logic (right-side exit path)
- Exact operator-instance binding (supports duplicate operators)
- Duplicate operator disambiguation with subscripts (example: *₁, *₂)
- Solve history panel
- Final game completion overlay

## Run Locally

1. Open this project folder.
2. Start PHP server:

   ```powershell
   php -S 127.0.0.1:8000 -t .
   ```

3. Open:

   http://127.0.0.1:8000

## Project Structure

- index.php: app layout and PHP level data
- style.css: styling and animations
- game.js: game logic and interactivity

## Author

Yash Singhal
