<?php
$levels = [
    [
        'id' => 1,
        'name' => 'Warm Up Lane',
        'targetEquation' => '( 8 + 4 ) * 2',
        'numbers' => [8, 4, 2],
        'operators' => ['+', '*'],
        'busPlacements' => [
            ['symbol' => '+', 'row' => 2, 'col' => 4],
            ['symbol' => '*', 'row' => 2, 'col' => 2]
        ]
    ],
    [
        'id' => 2,
        'name' => 'Power Junction',
        'targetEquation' => '3 + 2 * 5',
        'numbers' => [3, 2, 5],
        'operators' => ['+', '*'],
        'busPlacements' => [
            ['symbol' => '*', 'row' => 1, 'col' => 4],
            ['symbol' => '+', 'row' => 1, 'col' => 2]
        ]
    ],
    [
        'id' => 3,
        'name' => 'Final Traffic Knot',
        'targetEquation' => '18 / ( 3 + 3 ) + 7 * 2',
        'numbers' => [18, 3, 3, 7, 2],
        'operators' => ['+', '+', '*', '/'],
        'busPlacements' => [
            ['symbol' => '+', 'row' => 0, 'col' => 4],
            ['symbol' => '/', 'row' => 0, 'col' => 3],
            ['symbol' => '*', 'row' => 0, 'col' => 2],
            ['symbol' => '+', 'row' => 0, 'col' => 1]
        ]
    ]
];
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>BODMAS Bus Jam</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;700;800&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="scene-glow scene-glow-left" aria-hidden="true"></div>
    <div class="scene-glow scene-glow-right" aria-hidden="true"></div>

    <main class="game-shell">
        <header class="top-bar">
            <div>
                <p class="eyebrow">Math Priority Challenge</p>
                <h1>BODMAS Bus Jam</h1>
            </div>
            <div class="hud">
                <div class="hud-card">
                    <span class="hud-label">Level</span>
                    <strong id="levelName">-</strong>
                </div>
                <div class="hud-card">
                    <span class="hud-label">Score</span>
                    <strong id="score">0</strong>
                </div>
            </div>
        </header>

        <section class="briefing">
            <p><strong>Target Equation:</strong> <span id="targetEquation">-</span></p>
            <p><strong>Next Required Bus:</strong> <span id="nextTokenHint">-</span></p>
            <p><strong>Tip:</strong> Duplicate operators are tagged with subscripts (for example *₁, *₂) in both lane and lot.</p>
            <p id="feedback" class="feedback">Equation is pre-built. Click only the bus that matches the next BODMAS solve step.</p>
        </section>

        <section class="lot-wrap">
            <h2>Parking Lot</h2>
            <div id="parkingLot" class="parking-lot" aria-live="polite"></div>
        </section>

        <section class="queue-wrap">
            <div class="queue-header">
                <h2>Equation Lane</h2>
                <div class="controls">
                    <button id="restartBtn" type="button">Restart Level</button>
                    <button id="nextLevelBtn" type="button" disabled>Next Level</button>
                </div>
            </div>
            <div id="equationLane" class="equation-lane"></div>
            <p class="result-line">Result: <span id="resultValue">-</span></p>
        </section>

        <footer class="app-footer">
            <p>Copyright © Yash Singhal</p>
        </footer>
    </main>

    <div id="gameCompleteOverlay" class="game-complete-overlay" hidden>
        <div class="game-complete-card">
            <h2>Game Complete</h2>
            <p>All Equations Solved</p>
            <button id="playAgainBtn" type="button">Play Again</button>
        </div>
    </div>

    <script>
        window.BODMAS_LEVELS = <?php echo json_encode($levels, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); ?>;
    </script>
    <script src="game.js"></script>
</body>
</html>
