// Cometa visto de perto, com base no 67P/Churyumov-Gerasimenko, que a sonda Rosetta acompanhou de 2014 a 2016:
// dois blocos unidos por um pescoço liso, penhascos, poços, pedras soltas e jatos do lado do Sol.
// O real é escuro como carvão; aqui ele está mais claro, para dar para ver. As medidas são em raios do astro.
const solarComet = (function () {
    const TURN = Math.PI * 2;
    // Números sempre iguais, para ele ter sempre a mesma cara
    const scatter = (amount, seed) => Array.from({ length: amount }, (_, index) => [0.618034, 0.754878, 0.569840, 0.819173]
        .map((step, axis) => (index * step + seed * (axis + 1) * 0.37) % 1));
    const BODY = { x: -0.27, y: 0.32, wide: 0.68, tall: 0.5, turn: 0.12, seed: 1 };
    const HEAD = { x: 0.42, y: -0.43, wide: 0.45, tall: 0.37, turn: 0.35, seed: 4 };
    let ctx = null;

    // Contorno irregular de um dos blocos
    function outline({ x, y, wide, tall, turn, seed }, shrink = 1) {
        const path = new Path2D();
        for (let step = 0; step < 72; step++) {
            const angle = step / 72 * TURN;
            const bump = shrink * (1 + 0.05 * Math.sin(angle * 3 + seed) + 0.035 * Math.sin(angle * 5 + seed * 2)
                + 0.018 * Math.sin(angle * 11 + seed * 3) + 0.012 * Math.sin(angle * 19 + seed));
            const [left, top] = [Math.cos(angle) * wide * bump, Math.sin(angle) * tall * bump];
            path.lineTo(x + left * Math.cos(turn) - top * Math.sin(turn), y + left * Math.sin(turn) + top * Math.cos(turn));
        }
        path.closePath();
        return path;
    }
    const NECK = new Path2D('M-0.34 -0.08 C-0.16 -0.16 -0.02 -0.3 0.08 -0.5 L0.62 -0.16 C0.44 0 0.36 0.14 0.34 0.34 Z');
    const LOBES = [BODY, HEAD].map((lobe) => ({
        lobe,
        path: outline(lobe),
        layers: [0.9, 0.77, 0.63, 0.48].map((shrink) => outline(lobe, shrink)), // Camadas, como em uma cebola
        spots: inside(lobe, 60, lobe.seed),
        craters: inside(lobe, 20, lobe.seed + 2),
        stones: inside(lobe, 70, lobe.seed + 5)
    }));
    const WHOLE = new Path2D();
    [NECK, ...LOBES.map(({ path }) => path)].forEach((path) => WHOLE.addPath(path));
    // Pedras do pescoço, mais juntas perto do penhasco
    const NECK_STONES = scatter(60, 3).map(([along, across, size]) => {
        const far = across * across * 0.24;
        return [-0.07 + along * 0.44 - far * 0.55, -0.24 + along * 0.3 + far * 0.8, 0.004 + size ** 4 * 0.02];
    });
    const JETS = [[0.1, 1, 0], [-0.5, 0.8, 1], [0.55, 0.7, 2], [-0.95, 0.55, 3], [0.95, 0.5, 4]];
    const DUST = scatter(90, 6);

    function inside({ x, y, wide, tall, turn }, amount, seed) {
        return scatter(amount, seed).map(([angle, far, size, tone]) => {
            const reach = Math.sqrt(far) * 0.9;
            const [left, top] = [Math.cos(angle * TURN) * wide * reach, Math.sin(angle * TURN) * tall * reach];
            return [x + left * Math.cos(turn) - top * Math.sin(turn), y + left * Math.sin(turn) + top * Math.cos(turn), size, tone];
        });
    }

    function spot(x, y, wide, tall, color, turn = 0) {
        ctx.beginPath();
        ctx.ellipse(x, y, wide, tall, turn, 0, TURN);
        ctx.fillStyle = color;
        ctx.fill();
    }

    function stone(x, y, size, sunX, sunY) {
        spot(x - sunX * size * 0.5, y - sunY * size * 0.5, size * 1.2, size * 0.95, 'rgba(18, 16, 15, 0.5)', Math.atan2(sunY, sunX));
        const turn = size * 900; // Cada uma virada para um lado
        ctx.beginPath();
        [1, 0.82, 1.02, 0.85, 0.98, 0.8, 0.95].forEach((far, corner) => {
            const angle = turn + corner / 7 * TURN;
            ctx.lineTo(x + Math.cos(angle) * size * far, y + Math.sin(angle) * size * far * 0.88);
        });
        ctx.closePath();
        ctx.fillStyle = '#756d64';
        ctx.fill();
        spot(x + sunX * size * 0.22, y + sunY * size * 0.22, size * 0.62, size * 0.55, 'rgba(176, 166, 154, 0.75)', turn);
    }

    // A parede que pega sol é a do lado oposto a ele
    function crater(x, y, size, sunX, sunY) {
        spot(x - sunX * size * 0.12, y - sunY * size * 0.12, size * 1.12, size, '#8d847a');
        spot(x, y, size, size * 0.88, '#38332f');
        spot(x - sunX * size * 0.24, y - sunY * size * 0.24, size * 0.7, size * 0.6, '#655d55');
    }

    function paintLobe({ path, layers, spots, craters, stones }, sunX, sunY) {
        ctx.save();
        ctx.fillStyle = '#6b635b';
        ctx.fill(path);
        ctx.clip(path);
        spots.forEach(([x, y, size, tone]) => spot(x, y, 0.05 + size * 0.11, 0.03 + size * 0.06,
            tone > 0.5 ? 'rgba(134, 123, 111, 0.3)' : 'rgba(66, 58, 52, 0.32)', tone * 6));
        layers.forEach((layer) => { // Degraus: um fio de sombra e um de luz
            ctx.lineWidth = 0.012;
            ctx.strokeStyle = 'rgba(38, 33, 30, 0.4)';
            ctx.stroke(layer);
            ctx.save();
            ctx.translate(-sunX * 0.011, -sunY * 0.011);
            ctx.lineWidth = 0.006;
            ctx.strokeStyle = 'rgba(178, 166, 152, 0.4)';
            ctx.stroke(layer);
            ctx.restore();
        });
        craters.forEach(([x, y, size]) => crater(x, y, 0.016 + size ** 3 * 0.075, sunX, sunY));
        stones.forEach(([x, y, size]) => stone(x, y, 0.004 + size ** 5 * 0.016, sunX, sunY));
        ctx.restore();
    }

    function paintNeck(sunX, sunY) {
        ctx.save();
        const soft = ctx.createLinearGradient(0.07, -0.12, -0.06, 0.09); // A poeira se mistura ao bloco maior
        soft.addColorStop(0, '#857b70');
        soft.addColorStop(1, 'rgba(133, 123, 112, 0)');
        ctx.fillStyle = soft;
        ctx.fill(NECK);
        ctx.clip(NECK);
        ctx.lineWidth = 0.005;
        for (let row = 0; row < 15; row++) { // Ondas na poeira, parecidas com dunas
            const far = row * 0.026;
            ctx.beginPath();
            for (let step = 0; step <= 20; step++) {
                const along = step / 20;
                const wave = 0.008 * Math.sin(along * 17 + row * 1.7) + 0.03 * Math.sin(along * Math.PI + row * 0.12);
                ctx.lineTo(-0.16 + along * 0.62 - far * 0.55 + wave, -0.33 + along * 0.42 + far * 0.8 + wave);
            }
            const strength = 0.34 * Math.min((15 - row) / 7, 1);
            ctx.strokeStyle = row % 2 ? `rgba(58, 51, 46, ${strength})` : `rgba(190, 178, 163, ${strength})`;
            ctx.stroke();
        }
        ctx.restore();
    }

    // Parede da cabeça virada para o pescoço, com fendas de cima a baixo. A real tem uns 900 m
    function paintCliff() {
        ctx.save();
        ctx.clip(LOBES[1].path);
        const edge = (along, up) => [0.0 + along * 0.5 + up * 0.11, -0.36 + along * 0.36 - up * 0.16 + 0.05 * Math.sin(along * Math.PI)];
        ctx.beginPath();
        for (let step = 0; step <= 16; step++) ctx.lineTo(...edge(step / 16, -0.8));
        for (let step = 16; step >= 0; step--) ctx.lineTo(...edge(step / 16, 1 + 0.12 * Math.sin(step * 2.3)));
        ctx.closePath();
        ctx.fillStyle = '#564e47';
        ctx.fill();
        for (let crack = 0; crack < 34; crack++) {
            const along = crack / 33;
            ctx.beginPath();
            for (let step = 0; step <= 5; step++) ctx.lineTo(...edge(along + 0.008 * Math.sin(crack * 3 + step * 2), -0.8 + step * (0.3 + 0.05 * Math.sin(crack * 5))));
            ctx.lineWidth = crack % 3 ? 0.004 : 0.008;
            ctx.strokeStyle = crack % 2 ? 'rgba(28, 24, 22, 0.6)' : 'rgba(164, 152, 138, 0.45)';
            ctx.stroke();
        }
        [[0.25, 0.3], [0.52, 0.05], [0.58, 0.16], [0.8, 0.45]].forEach(([along, up], index) => { // Gelo à mostra
            const [x, y] = edge(along, up);
            spot(x, y, 0.016 - index * 0.002, 0.007, '#dcecf7', 0.6);
        });
        ctx.restore();
    }

    // O módulo Philae parou meio tombado, na sombra de um paredão. Aqui está enorme, para dar para achar
    function paintPhilae() {
        ctx.save();
        ctx.translate(0.5, -0.3);
        ctx.rotate(-0.5);
        ctx.scale(0.03, 0.03);
        spot(0.2, 0.7, 1.9, 0.5, 'rgba(15, 13, 12, 0.6)');
        ctx.lineWidth = 0.16;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#d5dae0';
        [[-1.5, 0.9], [0.1, 1.2], [1.5, 0.8]].forEach(([x, y]) => {
            ctx.beginPath();
            ctx.moveTo(0, 0.1);
            ctx.lineTo(x, y);
            ctx.moveTo(x - 0.25, y);
            ctx.lineTo(x + 0.25, y);
            ctx.stroke();
        });
        ctx.beginPath();
        [[-0.8, -0.7], [0.5, -0.9], [0.95, -0.4], [0.8, 0.3], [-0.6, 0.35], [-0.95, -0.1]].forEach((corner) => ctx.lineTo(...corner));
        ctx.closePath();
        ctx.fillStyle = '#2c4468';
        ctx.fill();
        ctx.lineWidth = 0.1;
        ctx.stroke();
        ctx.lineWidth = 0.05;
        ctx.beginPath();
        [-0.4, 0, 0.4].forEach((x) => {
            ctx.moveTo(x, -0.75);
            ctx.lineTo(x, 0.3);
        });
        ctx.moveTo(-0.9, -0.2);
        ctx.lineTo(0.9, -0.2);
        ctx.stroke();
        ctx.restore();
    }

    function paintJets(light, time, activity) {
        JETS.forEach(([turn, power, seed]) => {
            const angle = light + turn;
            // Nasce na superfície do bloco que estiver daquele lado
            const { lobe } = LOBES[seed % 2];
            const [startX, startY] = [lobe.x + Math.cos(angle) * lobe.wide * 0.72, lobe.y + Math.sin(angle) * lobe.tall * 0.72];
            const long = (0.5 + 0.55 * power) * (0.9 + 0.1 * Math.sin(time * 1.3 + seed * 2)) * (0.4 + 0.6 * activity);
            ctx.save();
            ctx.translate(startX, startY);
            ctx.rotate(angle + 0.05 * Math.sin(time * 0.6 + seed));
            const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, long);
            fade.addColorStop(0, `rgba(225, 238, 250, ${0.13 * activity * power})`);
            fade.addColorStop(1, 'rgba(225, 238, 250, 0)');
            ctx.fillStyle = fade;
            for (let open = 0.26; open > 0.01; open -= 0.025) { // Mais forte no meio
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.arc(0, 0, long, -open, open);
                ctx.fill();
            }
            ctx.restore();
        });
    }

    return {
        // light é a direção do Sol; activity, de 0 a 1, cresce perto dele
        draw(context, x, y, radius, light, time, activity) {
            ctx = context;
            const [sunX, sunY] = [Math.cos(light), Math.sin(light)];
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(radius, radius);
            ctx.lineJoin = 'round';

            const haze = ctx.createRadialGradient(0, 0, 0.3, 0, 0, 1.9); // A nuvem de gás e poeira em volta
            haze.addColorStop(0, `rgba(170, 205, 230, ${0.34 * activity})`);
            haze.addColorStop(1, 'rgba(170, 205, 230, 0)');
            spot(0, 0, 1.9, 1.9, haze);
            paintJets(light, time, activity);

            ctx.fillStyle = '#6b635b'; // Fundo do pescoço, para o céu não aparecer na parte que se mistura
            ctx.fill(NECK);
            paintLobe(LOBES[0], sunX, sunY);
            paintNeck(sunX, sunY);
            paintLobe(LOBES[1], sunX, sunY);
            paintCliff();
            NECK_STONES.forEach(([left, top, size]) => stone(left, top, size, sunX, sunY));
            stone(-0.1, 0.13, 0.034, sunX, sunY);

            ctx.save();
            ctx.clip(WHOLE);
            LOBES.forEach(({ lobe, path }) => { // Cada bloco é redondo: escurece para longe do Sol
                const shade = ctx.createRadialGradient(lobe.x + sunX * lobe.wide * 0.5, lobe.y + sunY * lobe.tall * 0.5, lobe.tall * 0.3,
                    lobe.x, lobe.y, lobe.wide * 1.25);
                shade.addColorStop(0, 'rgba(255, 240, 215, 0.16)');
                shade.addColorStop(0.35, 'rgba(12, 12, 16, 0)');
                shade.addColorStop(1, 'rgba(12, 12, 16, 0.6)');
                ctx.fillStyle = shade;
                ctx.fill(path);
            });
            const night = ctx.createLinearGradient(sunX, sunY, -sunX, -sunY);
            night.addColorStop(0.45, 'rgba(8, 10, 16, 0)');
            night.addColorStop(0.95, 'rgba(8, 10, 16, 0.6)');
            ctx.fillStyle = night;
            ctx.fillRect(-1.3, -1.3, 2.6, 2.6);
            ctx.restore();
            paintPhilae();

            DUST.forEach(([angle, far, size, tone]) => { // Grãos que se soltam e se afastam
                const reach = 0.5 + ((far + time * (0.02 + size * 0.03)) % 1) * 1.3;
                const turn = angle * TURN;
                spot(Math.cos(turn) * reach, Math.sin(turn) * reach, 0.003 + size * 0.004, 0.003 + size * 0.004,
                    `rgba(240, 244, 248, ${(0.25 + tone * 0.5) * (1.8 - reach) / 1.3 * (0.3 + 0.7 * activity)})`);
            });
            ctx.restore();
        }
    };
})();
