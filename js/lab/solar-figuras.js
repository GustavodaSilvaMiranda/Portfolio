// Figuras que explicam o sistema solar. Usa js/lab/figuras.js.
(function () {
    const TURN = Math.PI * 2;
    const BLUE = '#8fc1ee';
    const GOLD = '#ffd97a';
    const WHITE = '#f1f3f5';
    const MUTED = '#b9c0c7';
    const NIGHT = 'rgba(10, 14, 22, 0.72)';

    const mix = (from, to, part) => from + (to - from) * part;

    function disc(ctx, x, y, radius, color) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TURN);
        ctx.fillStyle = color;
        ctx.fill();
    }

    function sun(ctx, x, y, radius) {
        disc(ctx, x, y, radius * 1.5, 'rgba(255, 200, 100, 0.2)');
        disc(ctx, x, y, radius, GOLD);
    }

    // Metade escura; light é a direção da luz
    function night(ctx, x, y, radius, light) {
        ctx.beginPath();
        ctx.arc(x, y, radius, light + Math.PI / 2, light + Math.PI * 1.5);
        ctx.fillStyle = NIGHT;
        ctx.fill();
    }

    function line(ctx, points, color, thick, dash = []) {
        ctx.beginPath();
        points.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.setLineDash(dash);
        ctx.strokeStyle = color;
        ctx.lineWidth = thick;
        ctx.stroke();
        ctx.setLineDash([]);
    }

    function oval(ctx, x, y, width, height, color) {
        ctx.beginPath();
        ctx.ellipse(x, y, width, height, 0, 0, TURN);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }

    // ---------- Figura 1: o ciclo de vida das estrelas ----------
    // Nomes em linhas curtas, para caber no celular
    const LIVES = [
        { pace: 2.4, names: [['como o Sol'], ['gigante', 'vermelha'], ['solta gás'], ['anã branca']] },
        { pace: 1.7, names: [['muita massa'], ['supergigante'], ['supernova'], ['de nêutrons', 'ou buraco', 'negro']] } // Vive bem menos
    ];
    const WIDE_NAMES = { 'gigante,vermelha': 'gigante vermelha', 'solta gás': 'solta camadas de gás',
        'muita massa': 'estrela com muita massa', 'como o Sol': 'estrela como o Sol' };
    const EJECTED = Array.from({ length: 46 }, (_, index) => [index * 2.39996, 0.55 + 0.45 * (index * 0.754878 % 1)]);

    function glowing(ctx, x, y, radius, color, halo) {
        const light = ctx.createRadialGradient(x, y, radius * 0.5, x, y, radius * 1.7);
        light.addColorStop(0, halo);
        light.addColorStop(1, 'rgba(0, 0, 0, 0)');
        disc(ctx, x, y, radius * 1.7, light);
        disc(ctx, x, y, radius, color);
        disc(ctx, x - radius * 0.12, y - radius * 0.12, radius * 0.6, 'rgba(255, 255, 255, 0.28)');
    }

    // Cada etapa recebe show, de 0 a 1: quanto dela já aconteceu
    const STAGES = [[
        (ctx, x, y, show) => glowing(ctx, x, y, 15 * show, GOLD, 'rgba(255, 200, 100, 0.6)'),
        (ctx, x, y, show) => glowing(ctx, x, y, mix(15, 31, show), `rgb(255, ${mix(217, 112, show)}, ${mix(122, 72, show)})`, 'rgba(255, 110, 70, 0.5)'),
        (ctx, x, y, show) => { // O gás vai embora, e o núcleo aparece
            [[1, '143, 193, 238'], [0.78, '127, 192, 154'], [0.56, '255, 143, 128']].forEach(([far, color]) => {
                ctx.beginPath();
                ctx.arc(x, y, mix(8, 38 * far, show), 0, TURN);
                ctx.strokeStyle = `rgba(${color}, 0.55)`;
                ctx.lineWidth = 7;
                ctx.stroke();
            });
            disc(ctx, x, y, 4, WHITE);
        },
        (ctx, x, y, show) => glowing(ctx, x, y, mix(9, 5, show), '#e6f1ff', 'rgba(170, 210, 255, 0.9)')
    ], [
        (ctx, x, y, show) => glowing(ctx, x, y, 22 * show, '#9fcbff', 'rgba(120, 180, 255, 0.6)'),
        (ctx, x, y, show) => glowing(ctx, x, y, mix(22, 38, show), `rgb(${mix(159, 255, show)}, ${mix(203, 90, show)}, ${mix(255, 64, show)})`, 'rgba(255, 90, 60, 0.5)'),
        (ctx, x, y, show) => { // A explosão espalha o material
            const flash = Math.sin(Math.min(show, 1) * Math.PI);
            glowing(ctx, x, y, 7 + 26 * flash, '#fff3d0', 'rgba(255, 220, 150, 0.8)');
            EJECTED.forEach(([angle, far], index) => {
                const reach = 42 * far * show;
                const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
                line(ctx, [[x + cos * reach * 0.55, y + sin * reach * 0.55], [x + cos * reach, y + sin * reach]], [GOLD, '#ff8f80', BLUE][index % 3], 2);
            });
        },
        (ctx, x, y, show, time) => { // Um dos dois, conforme a massa que sobra
            const star = x - 21;
            const beam = time * 1.6 + 0.5;
            const [cos, sin] = [Math.cos(beam) * 19 * show, Math.sin(beam) * 19 * show];
            line(ctx, [[star - cos, y - sin], [star + cos, y + sin]], 'rgba(143, 193, 238, 0.8)', 3);
            disc(ctx, star, y, 5 * show, WHITE);
            const hole = x + 21;
            disc(ctx, hole, y, 11 * show, '#000');
            ctx.beginPath();
            ctx.ellipse(hole, y, 18 * show, 5 * show, -0.25, 0, TURN);
            ctx.strokeStyle = GOLD;
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(hole, y, 11 * show, Math.PI - 0.25, TURN - 0.25);
            ctx.fillStyle = '#000';
            ctx.fill();
        }
    ]];

    function drawLives(ctx, width, height, time) {
        const narrow = width < 480;
        const step = width / 4;
        LIVES.forEach(({ pace, names }, row) => {
            const y = height * (row ? 0.68 : 0.19);
            names.forEach((name, place) => {
                const start = place * pace;
                const show = figurePart(time, start, pace * 0.75);
                if (!show) return;
                const x = step * (place + 0.5);
                if (place) { // Seta vinda da etapa anterior
                    const middle = step * place;
                    const size = narrow ? 3 : 6;
                    line(ctx, [[middle - size, y - size], [middle, y], [middle - size, y + size]], MUTED, 2);
                }
                ctx.save();
                ctx.translate(x, y);
                if (narrow) ctx.scale(0.72, 0.72);
                STAGES[row][place](ctx, 0, 0, show, time);
                ctx.restore();
                ctx.globalAlpha = Math.min(show * 2, 1);
                ctx.font = `${narrow ? 12 : 15}px Lato, sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillStyle = place === 0 ? GOLD : WHITE;
                const last = row === 1 && place === 3;
                const lines = narrow ? name : last ? ['estrela de nêutrons', 'ou buraco negro'] : [WIDE_NAMES[name] || name[0]];
                lines.forEach((text, index) => ctx.fillText(text, x, y + 60 + index * (narrow ? 14 : 18)));
                ctx.globalAlpha = 1;
            });
        });
    }

    // ---------- Figura 2: as estações ----------
    function tiltedEarth(ctx, x, y, radius, light, strong) {
        disc(ctx, x, y, radius, '#4d8cc7');
        const lean = 0.41; // 23,4 graus
        const [upX, upY] = [Math.sin(lean), -Math.cos(lean)];
        // Equador, em ângulo reto com o eixo
        line(ctx, [[x - upY * radius * -1, y + upX * radius * -1], [x + upY * -radius, y + upX * radius]], 'rgba(241, 243, 245, 0.8)', 1.5);
        night(ctx, x, y, radius, light);
        line(ctx, [[x - upX * radius * 1.6, y - upY * radius * 1.6], [x + upX * radius * 1.6, y + upY * radius * 1.6]], strong ? GOLD : MUTED, 2.5);
    }

    function drawSeasons(ctx, width, height, time) {
        const middle = [width / 2, height * 0.42];
        const wide = Math.min(width * 0.38, 270);
        const tall = wide * 0.3;
        const size = width < 480 ? 17 : 25;
        oval(ctx, ...middle, wide, tall, 'rgba(185, 192, 199, 0.4)');
        // Uma volta e meia: passa por junho, à esquerda, e para em dezembro, à direita
        const turn = Math.PI + TURN * 1.5 * figurePart(time, 0.3, 8.5);
        const place = (angle) => [middle[0] + Math.cos(angle) * wide, middle[1] + Math.sin(angle) * tall];
        const earth = (angle, strong) => {
            const [x, y] = place(angle);
            tiltedEarth(ctx, x, y, size, Math.atan2(middle[1] - y, middle[0] - x), strong);
        };
        if (time > 8.7) earth(Math.PI, false);
        const behind = Math.sin(turn) < 0;
        if (behind) earth(turn, true);
        sun(ctx, ...middle, width < 480 ? 20 : 28);
        if (!behind) earth(turn, true);
        const near = (side) => Math.cos(turn) * side > 0.75 || time > 8.7;
        const left = Math.max(middle[0] - wide, 70);
        const right = Math.min(middle[0] + wide, width - 76);
        figureLabel(ctx, 'junho', left, height - 52, near(-1) ? WHITE : MUTED);
        figureLabel(ctx, 'inverno no Brasil', left, height - 28, near(-1) ? BLUE : MUTED);
        figureLabel(ctx, 'dezembro', right, height - 52, near(1) ? WHITE : MUTED);
        figureLabel(ctx, 'verão no Brasil', right, height - 28, near(1) ? GOLD : MUTED);
    }

    // ---------- Figura 3: fases da Lua ----------
    function drawMoon(ctx, width, height, time) {
        const middle = [width / 2 + 14, 96];
        const wide = 72;
        const phase = time < 8 ? time / 8 % 1 : 0.16; // 0 é nova, 0,5 é cheia
        for (let i = 0; i < 4; i++) { // Luz do Sol, da esquerda
            const y = 40 + i * 38;
            line(ctx, [[12, y], [44, y]], GOLD, 2);
            line(ctx, [[37, y - 5], [44, y], [37, y + 5]], GOLD, 2);
        }
        oval(ctx, ...middle, wide, wide, 'rgba(185, 192, 199, 0.35)');
        disc(ctx, ...middle, 20, '#4d8cc7');
        night(ctx, ...middle, 20, Math.PI);
        const angle = Math.PI + phase * TURN; // Na nova, está entre a Terra e o Sol
        const [x, y] = [middle[0] + Math.cos(angle) * wide, middle[1] - Math.sin(angle) * wide];
        disc(ctx, x, y, 11, '#d9dee3');
        night(ctx, x, y, 11, Math.PI);

        // Como se vê daqui: crescente iluminada à esquerda, no hemisfério sul
        const [seenX, seenY, radius] = [width / 2 - 62, height - 56, 36];
        disc(ctx, seenX, seenY, radius, '#3a4048');
        const side = phase < 0.5 ? 1 : 0;
        const bulge = Math.cos(phase * TURN);
        ctx.beginPath();
        ctx.arc(seenX, seenY, radius, Math.PI / 2 + (side ? 0 : Math.PI), Math.PI * 1.5 + (side ? 0 : Math.PI));
        ctx.fillStyle = '#e8ecef';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(seenX, seenY, Math.abs(bulge) * radius, radius, 0, 0, TURN);
        ctx.fillStyle = bulge > 0 ? '#3a4048' : '#e8ecef';
        ctx.fill();
        const name = phase < 0.04 || phase > 0.96 ? 'nova' : phase < 0.21 ? 'crescente' : phase < 0.29 ? 'quarto crescente'
            : phase < 0.46 ? 'quase cheia' : phase < 0.54 ? 'cheia' : phase < 0.71 ? 'minguando' : phase < 0.79 ? 'quarto minguante' : 'minguante';
        figureLabel(ctx, name, seenX + 50, seenY + 6, WHITE, 'left');
    }

    // ---------- Figura 4: eclipse ----------
    function drawEclipse(ctx, width, height, time) {
        [[0, 0.22, 'quase todo mês'], [1.8, 0, 'de vez em quando']].forEach(([start, lean, name], row) => {
            const show = figurePart(time, start, 0.8);
            if (!show) return;
            ctx.globalAlpha = show;
            const y = height * (row ? 0.68 : 0.22);
            const earth = [width - 70, y];
            const moon = [earth[0] - 120 * Math.cos(lean), y - 120 * Math.sin(lean)];
            line(ctx, [[moon[0] - 34, moon[1] - 34 * lean], [earth[0] + 44, y + 44 * lean]], 'rgba(185, 192, 199, 0.6)', 1.5, [3, 5]);
            sun(ctx, 30, y, 22);
            // A sombra segue em linha reta, para longe do Sol
            const angle = Math.atan2(moon[1] - y, moon[0] - 30);
            const long = figurePart(time, start + 0.8, 0.9) * (row ? 102 : 165);
            const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
            ctx.beginPath();
            ctx.moveTo(moon[0] - sin * 9, moon[1] + cos * 9);
            ctx.lineTo(moon[0] + cos * long - sin * 4, moon[1] + sin * long + cos * 4);
            ctx.lineTo(moon[0] + cos * long + sin * 4, moon[1] + sin * long - cos * 4);
            ctx.lineTo(moon[0] + sin * 9, moon[1] - cos * 9);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
            ctx.fill();
            disc(ctx, ...earth, 20, '#4d8cc7');
            night(ctx, ...earth, 20, Math.PI);
            disc(ctx, ...moon, 9, '#d9dee3');
            night(ctx, ...moon, 9, Math.PI);
            if (row && time > start + 1.6) disc(ctx, earth[0] - 18, y, 4.5, '#0c1016');
            figureLabel(ctx, name, width / 2 - 24, y + 50, row ? GOLD : MUTED);
            ctx.globalAlpha = 1;
        });
    }

    // ---------- Figura 5: um giro de Vênus demora mais que o ano ----------
    function drawDay(ctx, width, height, time) {
        const middle = [width / 2, 104];
        const wide = 78;
        const year = Math.min(time / 6, 1);      // Uma volta no Sol
        const spin = year * 224.7 / 243;         // Parte do giro já feita
        oval(ctx, ...middle, wide, wide, 'rgba(185, 192, 199, 0.35)');
        ctx.beginPath();
        ctx.arc(...middle, wide, Math.PI / 2 - year * TURN, Math.PI / 2);
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 3;
        ctx.stroke();
        sun(ctx, ...middle, 20);
        const angle = Math.PI / 2 - year * TURN;
        const venus = [middle[0] + Math.cos(angle) * wide, middle[1] + Math.sin(angle) * wide];
        disc(ctx, ...venus, 17, '#e3c690');
        const flag = -Math.PI / 2 + spin * TURN; // Ao contrário da volta
        line(ctx, [venus, [venus[0] + Math.cos(flag) * 27, venus[1] + Math.sin(flag) * 27]], BLUE, 4);
        const left = 24;
        const room = width - 48;
        [['volta no Sol: 225 dias', year, GOLD], ['giro em torno de si: 243 dias', spin, BLUE]].forEach(([name, part, color], row) => {
            const y = height - 66 + row * 46;
            figureLabel(ctx, name, left, y - 9, color, 'left');
            ctx.fillStyle = '#3d444c';
            ctx.fillRect(left, y, room, 7);
            ctx.fillStyle = color;
            ctx.fillRect(left, y, room * part, 7);
        });
    }

    // ---------- Figura 6: trânsito de um planeta ----------
    function drawTransit(ctx, width, height, time) {
        const middle = [width / 2, 82];
        const radius = 52;
        const reach = width / 2 - 24;
        const moment = time < 7 ? time / 7 : 1;
        const planet = (part) => middle[0] - reach + part * reach * 2;
        const light = (part) => {
            const inside = (radius + 11 - Math.abs(planet(part) - middle[0])) / 22;
            return 1 - Math.min(Math.max(inside, 0), 1);
        };
        sun(ctx, ...middle, radius);
        disc(ctx, planet(moment), middle[1] + 10, 11, '#2b3138');
        const curve = (part) => [24 + part * reach * 2, height - 92 + (1 - light(part)) * 34];
        line(ctx, [[24, height - 30], [width - 24, height - 30]], 'rgba(185, 192, 199, 0.4)', 1);
        const points = [];
        for (let part = 0; part <= moment; part += 0.005) points.push(curve(part));
        line(ctx, points, GOLD, 3);
        if (points.length) disc(ctx, ...points[points.length - 1], 5, WHITE);
        figureLabel(ctx, 'brilho da estrela', 24, height - 106, MUTED, 'left');
        if (moment > 0.62) figureLabel(ctx, 'o planeta passou aqui', width / 2, height - 10, WHITE);
    }

    createFigures([
        ['solar-stars', drawLives, 9.4],
        ['solar-seasons', drawSeasons, 9.4],
        ['solar-moon', drawMoon, 8.1],
        ['solar-eclipse', drawEclipse, 3.8],
        ['solar-day', drawDay, 6.2],
        ['solar-transit', drawTransit, 7.1]
    ]);
})();
