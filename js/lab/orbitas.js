// Figuras que explicam a gravidade. Usa js/lab/figuras.js.
(function () {
    const TURN = Math.PI * 2;
    const BLUE = '#8fc1ee';
    const GOLD = '#ffd97a';
    const WHITE = '#f1f3f5';
    const MUTED = '#b9c0c7';
    const RED = '#ff8f80';

    function disc(ctx, x, y, radius, color) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TURN);
        ctx.fillStyle = color;
        ctx.fill();
    }

    function earth(ctx, x, y, radius) {
        disc(ctx, x, y, radius, '#4d8cc7');
        ctx.beginPath();
        ctx.ellipse(x - radius * 0.3, y - radius * 0.25, radius * 0.38, radius * 0.24, 0.5, 0, TURN);
        ctx.ellipse(x + radius * 0.35, y + radius * 0.35, radius * 0.3, radius * 0.2, -0.6, 0, TURN);
        ctx.fillStyle = '#7fc09a';
        ctx.fill();
    }

    function arrow(ctx, x, y, toX, toY, color) {
        const angle = Math.atan2(toY - y, toX - x);
        if (Math.hypot(toX - x, toY - y) < 2) return;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(toX, toY);
        [2.6, -2.6].forEach((turn) => {
            ctx.moveTo(toX, toY);
            ctx.lineTo(toX + Math.cos(angle + turn) * 9, toY + Math.sin(angle + turn) * 9);
        });
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.stroke();
    }

    // ---------- Figura 1: o canhão de Newton ----------
    const GROUND = 0.8; // Raio da Terra; o canhão fica a 1 do centro
    // Velocidade em relação à da órbita circular
    const SHOTS = [[0.45, RED, 0], [0.72, RED, 1.3], [1, GOLD, 2.8], [1.5, BLUE, 6.2]].map(([speed, color, start]) => {
        const points = [];
        let [x, y, vx, vy] = [0, -1, speed, 0];
        const step = 0.01;
        while (points.length < 640) {
            points.push([x, y]);
            const pull = (x * x + y * y) ** -1.5;
            vx -= x * pull * step;
            vy -= y * pull * step;
            x += vx * step;
            y += vy * step;
            if (Math.hypot(x, y) < GROUND) break;
        }
        return { points, color, start, duration: points.length / 200 };
    });

    function drawCannon(ctx, width, height, time) {
        const size = height * 0.36;
        const middle = [width * 0.42, height * 0.53];
        ctx.beginPath(); // Montanha
        ctx.moveTo(middle[0] - size * 0.2, middle[1] - size * 0.74);
        ctx.lineTo(middle[0], middle[1] - size * 0.98);
        ctx.lineTo(middle[0] + size * 0.2, middle[1] - size * 0.74);
        ctx.fillStyle = '#8b98a5';
        ctx.fill();
        earth(ctx, ...middle, size * GROUND);
        SHOTS.forEach(({ points, color, start, duration }) => {
            const shown = Math.floor(Math.min(Math.max((time - start) / duration, 0), 1) * points.length);
            if (!shown) return;
            ctx.beginPath();
            points.slice(0, shown).forEach(([x, y]) => ctx.lineTo(middle[0] + x * size, middle[1] + y * size));
            ctx.strokeStyle = color;
            ctx.lineWidth = 2.5;
            ctx.stroke();
            const [x, y] = points[shown - 1];
            disc(ctx, middle[0] + x * size, middle[1] + y * size, 5, color);
        });
        const left = width < 480 ? width - 82 : width * 0.76;
        if (time > 0.3) figureLabel(ctx, 'cai', left, height - 66, RED, 'left');
        if (time > 2.8) figureLabel(ctx, 'dá a volta', left, height - 42, GOLD, 'left');
        if (time > 6.2) figureLabel(ctx, 'escapa', left, height - 18, BLUE, 'left');
    }

    // ---------- Figura 2: força e distância ----------
    function drawDistance(ctx, width, height, time) {
        const unit = (width - 100) / 3;
        ['1', '1/4', '1/9'].forEach((force, index) => {
            const y = height * (0.2 + index * 0.3);
            const far = index + 1;
            const show = figurePart(time, index * 1.2, 0.9);
            if (!show) return;
            const x = 36 + unit * far * show;
            ctx.setLineDash([3, 6]);
            ctx.strokeStyle = 'rgba(185, 192, 199, 0.5)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(36, y);
            ctx.lineTo(x, y);
            ctx.stroke();
            ctx.setLineDash([]);
            disc(ctx, 36, y, 20, GOLD);
            disc(ctx, x, y, 9, BLUE);
            const pull = figurePart(time, index * 1.2 + 0.7, 0.5);
            const long = (unit - 36) * pull / far ** 2;
            arrow(ctx, x - 11, y, x - 11 - Math.max(long, 6 * pull), y, WHITE);
            figureLabel(ctx, `distância ${far}: força ${force}`, 66, y + 36, index ? MUTED : WHITE, 'left');
        });
    }

    // ---------- Figura 3: a Terra e a maçã ----------
    function drawApple(ctx, width, height, time) {
        const middle = width / 2;
        const ground = height * 0.62;
        const fall = Math.min(Math.max((time - 1.8) / 1.4, 0), 1) ** 2;
        const y = 56 + (ground - 13 - 56) * fall;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, width, height);
        ctx.clip();
        earth(ctx, middle, ground + 150, 150);
        ctx.restore();
        disc(ctx, middle, y, 12, RED);
        ctx.strokeStyle = '#7fc09a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(middle, y - 11);
        ctx.lineTo(middle + 5, y - 19);
        ctx.stroke();
        const show = figurePart(time, 0.3, 0.8);
        const top = Math.min(y, ground - 60); // A seta acompanha a maçã até o chão
        arrow(ctx, middle - 34, top, middle - 34, top + 52 * show, GOLD);
        arrow(ctx, middle + 34, ground - 8, middle + 34, ground - 8 - 52 * show, GOLD);
        if (show > 0.5) figureLabel(ctx, 'mesma força', middle + 52, ground - 50, GOLD, 'left');
        if (time > 3.2) figureLabel(ctx, 'só a maçã parece se mover', middle, 40, WHITE);
    }

    // ---------- Figura 4: áreas iguais em tempos iguais ----------
    const OVAL = 0.6; // Quanto a órbita é achatada
    // Lugar na órbita para cada momento, de 0 a 1 (0 é o ponto mais perto da estrela)
    function orbit(moment) {
        const mean = moment * TURN;
        let angle = mean;
        for (let i = 0; i < 12; i++) angle -= (angle - OVAL * Math.sin(angle) - mean) / (1 - OVAL * Math.cos(angle));
        return [Math.cos(angle) - OVAL, Math.sqrt(1 - OVAL ** 2) * Math.sin(angle)];
    }

    function drawKepler(ctx, width, height, time) {
        const size = Math.min(width * 0.44, height * 0.5);
        const star = [width / 2 + size * OVAL, height * 0.47];
        const place = (moment) => {
            const [x, y] = orbit(moment);
            return [star[0] + x * size, star[1] - y * size];
        };
        const span = 0.12;
        const turn = Math.min(time / 5, 1.74); // Voltas; termina longe das áreas
        const sweep = (start, color) => { // Pinta conforme o planeta passa
            const shown = Math.min(Math.max(turn - start, 0), span);
            if (!shown) return;
            ctx.beginPath();
            ctx.moveTo(...star);
            for (let i = 0; i <= 24; i++) ctx.lineTo(...place(start + shown * i / 24));
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();
        };
        sweep(0.5 - span / 2, 'rgba(143, 193, 238, 0.45)');
        sweep(1 - span / 2, 'rgba(255, 217, 122, 0.5)');
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) ctx.lineTo(...place(i / 120));
        ctx.strokeStyle = 'rgba(241, 243, 245, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        disc(ctx, ...star, 14, GOLD);
        disc(ctx, ...place(turn), 8, WHITE);
        figureLabel(ctx, 'devagar', width / 2 - size * 0.62, height - 12, BLUE);
        figureLabel(ctx, 'rápido', width / 2 + size * 0.72, height - 12, GOLD);
    }

    // ---------- Figura 5: marés ----------
    function drawTides(ctx, width, height, time) {
        const middle = [width / 2, height / 2];
        const angle = -TURN * (1 - figurePart(time, 0, 7)) - 0.25;
        const far = Math.min(width / 2 - 24, height / 2 - 20);
        ctx.save();
        ctx.translate(...middle);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.ellipse(0, 0, 74, 52, 0, 0, TURN);
        ctx.fillStyle = 'rgba(143, 193, 238, 0.55)';
        ctx.fill();
        arrow(ctx, 80, 0, far - 20, 0, GOLD);
        disc(ctx, far, 0, 13, '#cfd6dd');
        ctx.restore();
        earth(ctx, ...middle, 46);
        figureLabel(ctx, 'mar alto dos dois lados', width / 2, height - 14, BLUE);
    }

    // ---------- Figura 6: cair junto com a nave ----------
    function drawFloat(ctx, width, height, time) {
        const radius = 230;
        const center = [width / 2, height + 110];
        const angle = -0.6 + 0.75 * figurePart(time, 0, 6);
        earth(ctx, ...center, radius);
        ctx.beginPath();
        ctx.arc(...center, radius + 75, 0, TURN);
        ctx.setLineDash([3, 7]);
        ctx.strokeStyle = 'rgba(185, 192, 199, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.save();
        ctx.translate(...center);
        ctx.rotate(angle);
        ctx.translate(0, -radius - 75);
        ctx.fillStyle = '#26303a';
        ctx.strokeStyle = WHITE;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.rect(-48, -34, 96, 60);
        ctx.fill();
        ctx.stroke();
        ctx.translate(-8, -6 + Math.sin(time * 1.5) * 3); // Astronauta
        ctx.rotate(0.5 + Math.sin(time) * 0.15);
        disc(ctx, 0, -11, 8, WHITE);
        ctx.beginPath();
        ctx.moveTo(0, -3);
        ctx.lineTo(0, 9);
        [[0, 1, -12, -4], [0, 1, 12, -3], [0, 9, -7, 19], [0, 9, 8, 18]].forEach(([x, y, toX, toY]) => {
            ctx.moveTo(x, y);
            ctx.lineTo(toX, toY);
        });
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
        // As duas quedas, iguais
        const down = (side, color) => {
            const turn = angle + side / (radius + 75);
            const at = (reach) => [center[0] + Math.sin(turn) * reach, center[1] - Math.cos(turn) * reach];
            arrow(ctx, ...at(radius + 44), ...at(radius + 10), color);
        };
        down(-14, WHITE);
        down(14, GOLD);
        figureLabel(ctx, 'os dois caem juntos', width / 2, 26, GOLD);
    }

    createFigures([
        ['gravity-cannon', drawCannon, 9.6],
        ['gravity-distance', drawDistance, 3.8],
        ['gravity-apple', drawApple, 3.6],
        ['gravity-kepler', drawKepler, 8.7],
        ['gravity-tides', drawTides, 7],
        ['gravity-float', drawFloat, 6]
    ]);
})();
