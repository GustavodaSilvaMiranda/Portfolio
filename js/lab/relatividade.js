// Figuras que explicam o buraco negro. Usa js/lab/figuras.js. A unidade é o raio do horizonte.
(function () {
    const TURN = Math.PI * 2;
    const BLUE = '#8fc1ee';
    const RED = '#ff8f80';
    const GOLD = '#ffd97a';
    const WHITE = '#f1f3f5';
    const MUTED = '#b9c0c7';

    function disc(ctx, x, y, radius, color) {
        ctx.beginPath();
        ctx.arc(x, y, Math.max(radius, 0), 0, TURN);
        ctx.fillStyle = color;
        ctx.fill();
    }

    function ring(ctx, x, y, radius, color, width) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TURN);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
    }

    function hole(ctx, x, y, radius) {
        disc(ctx, x, y, radius, '#000');
        ring(ctx, x, y, radius, 'rgba(255, 190, 110, 0.8)', 1.5);
    }

    // Segue a luz a partir de u = 1 / distância. Devolve os pontos e se ela caiu
    function trace(u, slope, angle, side, far) {
        const points = [];
        const step = 0.01;
        for (let k = 0; k < 4000; k++) {
            points.push([Math.cos(angle) / u, Math.sin(angle) / u]);
            if (u >= 1) return { points, fell: true };
            if (u <= 1 / far) break;
            const half = slope + (1.5 * u * u - u) * step / 2;
            const next = u + half * step;
            slope = half + (1.5 * next * next - next) * step / 2;
            u = Math.max(next, 1 / (far * 1.5));
            angle += step * side;
        }
        return { points, fell: false };
    }

    // Desenha um pedaço do caminho, de 0 a 1 do comprimento
    function drawPath(ctx, points, amount, place, color, width) {
        if (amount <= 0) return;
        ctx.beginPath();
        points.slice(0, Math.max(Math.ceil(points.length * amount), 2)).forEach((point) => ctx.lineTo(...place(point)));
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineJoin = 'round';
        ctx.stroke();
    }

    // ---------- Figura 1: clarões cada vez mais perto ----------
    const RAYS = 40;
    const FLASHES = [[3, 'A 3 raios'], [1.5, 'A 1,5 raio'], [1.05, 'A 1,05 raio'], [1, 'No horizonte']].map(([distance, name]) => {
        const rays = distance === 1 ? [] : Array.from({ length: RAYS }, (_, index) => {
            const angle = (index + 0.5) / RAYS * TURN; // Medido por quem está parado ali; 0 = para fora
            const reach = distance * Math.abs(Math.sin(angle)) / Math.sqrt(1 - 1 / distance);
            const u = 1 / distance;
            const slope = Math.sqrt(Math.max(1 / reach ** 2 - u * u + u ** 3, 0)) * -Math.sign(Math.cos(angle));
            return trace(u, slope, 0, Math.sign(Math.sin(angle)), 9);
        });
        return { distance, name, rays, free: rays.filter(({ fell }) => !fell).length };
    });

    function drawEscape(ctx, width, height, time) {
        const across = width < 480 ? 2 : 4;
        const boxWidth = width / across;
        const boxHeight = height / (4 / across);
        FLASHES.forEach(({ distance, name, rays, free }, index) => {
            const left = boxWidth * (index % across);
            const top = boxHeight * Math.floor(index / across);
            const picture = boxHeight - 50;
            const unit = Math.min(boxWidth, picture) / 8.5;
            const x = left + boxWidth / 2 - unit * distance * 0.5;
            const y = top + picture / 2;
            const start = index * 1.2;
            const grow = figurePart(time, start, 1.8);
            ctx.save();
            ctx.beginPath();
            ctx.rect(left + 4, top + 4, boxWidth - 8, picture - 4);
            ctx.clip();
            rays.forEach(({ points, fell }) => drawPath(ctx, points, grow,
                ([px, py]) => [x + px * unit, y + py * unit], fell ? RED : BLUE, 1.2));
            hole(ctx, x, y, unit);
            disc(ctx, x + distance * unit, y, 3.5 * figurePart(time, start, 0.3), WHITE);
            ctx.restore();
            figureLabel(ctx, name, left + boxWidth / 2, top + boxHeight - 32, WHITE);
            ctx.globalAlpha = figurePart(time, start + 1.4, 0.5);
            figureLabel(ctx, free ? `${free} escapam` : 'nenhum escapa', left + boxWidth / 2, top + boxHeight - 11, free ? BLUE : RED);
            ctx.globalAlpha = 1;
        });
    }

    // ---------------- Figura 2: a parte de trás vista por cima ----------------
    const LEAN = 0.12; // O disco, quase de lado
    const SOURCE = 5.5; // De onde a luz sai
    // Procura o raio que liga o olho, bem longe à direita, à parte de trás do disco
    const over = (function find() {
        let [low, high] = [2.7, 12];
        let points = [];
        for (let i = 0; i < 40; i++) {
            const height = (low + high) / 2;
            points = [];
            let u = 0.0001;
            let slope = 1 / height;
            for (let angle = 0; angle < Math.PI - LEAN; angle += 0.01) {
                if (u > 1 / 40) points.push([Math.cos(angle) / u, Math.sin(angle) / u]);
                const half = slope + (1.5 * u * u - u) * 0.005;
                u += half * 0.01;
                slope = half + (1.5 * u * u - u) * 0.005;
                if (u >= 1 || u <= 0) break;
            }
            if (u > 1 / SOURCE) low = height; // Passou perto demais
            else high = height;
        }
        return { height: low, points: points.reverse() };
    })();

    function drawOver(ctx, width, height, time) {
        const unit = Math.min(width / 19, height / 13);
        const x = width * 0.42;
        const y = height * 0.6;
        const place = ([px, py]) => [x + px * unit, y - py * unit];
        const eye = [width - 30, y - over.height * unit];
        const light = figurePart(time, 0.6, 2.4);
        const guess = figurePart(time, 3.2, 1.2);

        // O disco visto de lado
        ctx.lineCap = 'round';
        [[-1, 3, 7], [1, 3, 7]].forEach(([side, from, to]) => {
            const [c, s] = [Math.cos(LEAN) * side, -Math.sin(LEAN) * side];
            ctx.beginPath();
            ctx.moveTo(...place([c * from, s * from]));
            ctx.lineTo(...place([c * to, s * to]));
            ctx.strokeStyle = side < 0 ? '#5b9bd5' : '#f2c14e'; // As mesmas cores do telescópio
            ctx.lineWidth = 5;
            ctx.stroke();
        });
        hole(ctx, x, y, unit);
        const seen = over.points.filter((point) => place(point)[0] <= eye[0] - 12);
        drawPath(ctx, seen, light, place, WHITE, 2.5);
        disc(ctx, ...place(seen[0]), 5, WHITE);

        // O olho
        ctx.beginPath();
        ctx.ellipse(eye[0], eye[1], 13, 8, 0, 0, TURN);
        ctx.strokeStyle = WHITE;
        ctx.lineWidth = 2;
        ctx.stroke();
        disc(ctx, ...eye, 4, BLUE);

        // De onde o olho acha que a luz veio
        if (guess) {
            const end = place([-SOURCE, over.height]);
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(eye[0] - 16, eye[1]);
            ctx.lineTo(eye[0] - 16 + (end[0] - eye[0] + 16) * guess, eye[1]);
            ctx.strokeStyle = BLUE;
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.globalAlpha = figurePart(time, 4.2, 0.5);
            ring(ctx, ...end, 6, BLUE, 2);
            figureLabel(ctx, 'parece vir daqui', Math.max(end[0], 66), end[1] - 16, BLUE);
            ctx.globalAlpha = 1;
        }
        figureLabel(ctx, 'sai daqui', Math.max(place(seen[0])[0], 42), place(seen[0])[1] + 28, WHITE);
        figureLabel(ctx, 'frente do disco', x + unit * 5, y + unit * 0.7 + 34, GOLD);
    }

    // ---------- Figura 3: os relógios ----------
    const NEAR = 4 / 3;
    const PACE = Math.sqrt(1 - 1 / NEAR); // Exatamente metade

    function clock(ctx, x, y, radius, hours, color) {
        disc(ctx, x, y, radius, '#15181c');
        ring(ctx, x, y, radius, color, 3);
        for (let i = 0; i < 12; i++) {
            const angle = i / 12 * TURN;
            disc(ctx, x + Math.cos(angle) * radius * 0.82, y + Math.sin(angle) * radius * 0.82, i % 3 ? 1.2 : 2.4, MUTED);
        }
        [[hours / 12, 0.48, 4], [hours % 1, 0.7, 2]].forEach(([turn, length, width]) => {
            const angle = turn * TURN - Math.PI / 2;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + Math.cos(angle) * radius * length, y + Math.sin(angle) * radius * length);
            ctx.strokeStyle = WHITE;
            ctx.lineWidth = width;
            ctx.lineCap = 'round';
            ctx.stroke();
        });
    }

    function drawClocks(ctx, width, height, time) {
        const passed = 12 * Math.min(Math.max((time - 0.4) / 7, 0), 1);
        const radius = Math.min(width * 0.17, height * 0.23);
        const y = height * 0.4;
        [[0.27, passed, BLUE, 'Longe'], [0.73, passed * PACE, GOLD, 'Perto']].forEach(([place, hours, color, name]) => {
            const x = width * place;
            clock(ctx, x, y, radius, hours, color);
            figureLabel(ctx, name, x, y + radius + 34, color);
            const minutes = Math.floor(hours * 60 + 0.001);
            figureLabel(ctx, `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`, x, y + radius + 58, WHITE);
        });
    }

    // ---------- Figura 4: os tamanhos ----------
    // Tamanho do buraco negro e do objeto comparado, na mesma unidade
    const COIN = 1.77 / 2.7;    // Terra: 1,77 cm; moeda de 1 real: 2,7 cm
    const BRIDGE = 5.9 / 13.3;  // Sol: 5,9 km; ponte Rio-Niterói: 13,3 km

    function drawSizes(ctx, width, height, time) {
        const column = width / 2;
        const y = height * 0.42;
        const full = Math.min(column * 0.36, height * 0.32);
        [['Terra', '1,8 cm', ['#7fc0f0', '#1f5f9a']], ['Sol', '6 km', ['#fff0b8', '#f0962e']]].forEach(([name, size, colors], index) => {
            const x = column * (index + 0.5);
            const start = index * 2.6;
            const shrink = figurePart(time, start + 0.6, 1.2);
            const show = figurePart(time, start + 1.7, 0.7);
            const radius = full * (1 - shrink);
            if (radius > 0.5) {
                const paint = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, 0, x, y, radius);
                colors.forEach((color, stop) => paint.addColorStop(stop, color));
                disc(ctx, x, y, radius, paint);
            }
            ctx.globalAlpha = show;
            if (index) {
                const length = Math.min(column * 0.84, 300);
                ctx.beginPath(); // A ponte
                ctx.moveTo(x - length / 2, y + length * BRIDGE / 2 + 14);
                ctx.lineTo(x + length / 2, y + length * BRIDGE / 2 + 14);
                for (let i = 0; i <= 10; i++) {
                    const pillar = x - length / 2 + length * i / 10;
                    ctx.moveTo(pillar, y + length * BRIDGE / 2 + 14);
                    ctx.lineTo(pillar, y + length * BRIDGE / 2 + 22);
                }
                ctx.strokeStyle = MUTED;
                ctx.lineWidth = 3;
                ctx.lineCap = 'butt';
                ctx.stroke();
                if (show) hole(ctx, x, y, length * BRIDGE / 2);
            } else if (show) {
                disc(ctx, x, y, full, '#c9a24a'); // A moeda: borda dourada e miolo prateado
                disc(ctx, x, y, full * 0.7, '#b5bac0');
                hole(ctx, x, y, full * COIN);
            }
            ctx.globalAlpha = 1;
            figureLabel(ctx, show > 0.5 ? `${name}: ${size}` : name, x, height - 36, show > 0.5 ? GOLD : WHITE);
            ctx.globalAlpha = show;
            figureLabel(ctx, index ? 'e a ponte Rio-Niterói' : 'e a moeda de 1 real', x, height - 13, MUTED);
            ctx.globalAlpha = 1;
        });
    }

    createFigures([
        ['hole-escape', drawEscape, 5.6],
        ['hole-over', drawOver, 4.8],
        ['hole-clocks', drawClocks, 7.6],
        ['hole-sizes', drawSizes, 5.2]
    ]);
})();
