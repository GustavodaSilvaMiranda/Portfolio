// Laboratório: o desenho de perto de cada astro do sistema solar (usado por solar.js).
// Cada função desenha com o astro no ponto 0,0 e raio 1. "time" são os segundos de animação e
// "light" é o ângulo de onde vem a luz do Sol. É ilustração: nada aqui está em escala.
const solarSurfaces = (function () {
    const TURN = Math.PI * 2;
    let ctx = null;

    // ---------- Ferramentas ----------
    // Números "sorteados" sempre iguais, para cada astro ter sempre a mesma cara
    function sequence(seed) {
        let value = seed;
        return () => {
            value = (value * 16807) % 2147483647;
            return value / 2147483647;
        };
    }

    function list(total, seed, create) {
        const random = sequence(seed);
        return Array.from({ length: total }, (_, index) => create(random, index));
    }

    // Um ponto qualquer dentro do disco
    function spot(random, reach = 0.95) {
        const angle = random() * TURN;
        const distance = Math.sqrt(random()) * reach;
        return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
    }

    function oval(x, y, width, height, color, rotation = 0) {
        ctx.beginPath();
        ctx.ellipse(x, y, Math.max(width, 0), Math.max(height, 0), rotation, 0, TURN);
        ctx.fillStyle = color;
        ctx.fill();
    }

    const disc = (x, y, radius, color) => oval(x, y, radius, radius, color);

    function shape(points, color) {
        ctx.beginPath();
        points.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
    }

    function line(points, color, width) {
        ctx.beginPath();
        points.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
    }

    // Desenha só dentro do disco
    function inside(paint, rotation = 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, TURN);
        ctx.clip();
        ctx.rotate(rotation);
        paint();
        ctx.restore();
    }

    function glow(color, size) {
        const gradient = ctx.createRadialGradient(0, 0, 0.9, 0, 0, size);
        gradient.addColorStop(0, `rgba(${color}, 0.55)`);
        gradient.addColorStop(1, `rgba(${color}, 0)`);
        disc(0, 0, size, gradient);
    }

    // O lado que não recebe a luz do Sol fica escuro
    function shade(light) {
        const x = Math.cos(light);
        const y = Math.sin(light);
        const gradient = ctx.createLinearGradient(x, y, -x, -y);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
        gradient.addColorStop(0.45, 'rgba(8, 10, 24, 0.05)');
        gradient.addColorStop(1, 'rgba(8, 10, 24, 0.72)');
        disc(0, 0, 1.003, gradient);
    }

    // Algo em pé na beirada: dentro de "paint", o chão é y = 0 e o céu fica para cima
    function standing(angle, paint) {
        ctx.save();
        ctx.rotate(angle);
        ctx.translate(0, -0.99);
        paint();
        ctx.restore();
    }

    // Desenhar um emoji como texto é lento: cada um vira imagem uma vez e depois só é copiado
    const SPRITE = 256;
    const sprites = new Map();
    function sprite(text) {
        if (!sprites.has(text)) {
            const image = document.createElement('canvas');
            image.width = SPRITE;
            image.height = SPRITE;
            const paint = image.getContext('2d');
            paint.font = `${SPRITE * 0.7}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
            paint.textAlign = 'center';
            paint.fillStyle = '#fff';
            paint.fillText(text, SPRITE / 2, SPRITE * 0.8);
            sprites.set(text, image);
        }
        return sprites.get(text);
    }

    function emoji(text, size, flip = false) {
        const side = size / 0.7;
        ctx.save();
        if (flip) ctx.scale(-1, 1);
        ctx.drawImage(sprite(text), -side / 2, -side * 0.86, side, side); // Os pés ficam no chão
        ctx.restore();
    }

    function craters(items, dark, bright) {
        items.forEach(({ x, y, size }) => {
            disc(x, y, size, dark);
            ctx.beginPath();
            ctx.arc(x, y, size, 0.3, Math.PI + 0.3);
            ctx.strokeStyle = bright;
            ctx.lineWidth = size * 0.18;
            ctx.stroke();
        });
    }

    function smoke(time, seed, color) {
        for (let i = 0; i < 5; i++) {
            const age = (time * 0.22 + i / 5 + seed) % 1;
            ctx.globalAlpha = 0.55 * (1 - age);
            disc(Math.sin(age * 5 + seed * 9) * 0.03, -age * 0.28, 0.02 + age * 0.05, color);
        }
        ctx.globalAlpha = 1;
    }

    // ---------- Planetas de gás ----------
    // Faixas de nuvens com bordas onduladas, que correm em sentidos alternados
    function bands(colors, time, wave = 0.018) {
        const height = 2 / colors.length;
        colors.forEach((color, index) => {
            const top = -1 + index * height;
            ctx.beginPath();
            ctx.moveTo(-1, 1);
            for (let x = -1; x <= 1.001; x += 0.05) {
                const way = index % 2 ? 1 : -1;
                ctx.lineTo(x, top + Math.sin(x * (7 + index % 3 * 2) + time * 0.5 * way + index * 2) * wave * (index ? 1 : 0));
            }
            ctx.lineTo(1, 1);
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();
        });
    }

    // Uma mancha que some de um lado e volta do outro, como em uma bola girando
    function storm(angle, y, width, height, color) {
        const depth = Math.cos(angle);
        if (depth <= 0) return;
        oval(Math.sin(angle) * Math.sqrt(1 - y * y), y, width * depth, height, color);
    }

    function ringHalf(rings, tilt, front) {
        rings.forEach(([radius, width, color]) => {
            ctx.beginPath();
            ctx.ellipse(0, 0, radius, radius * tilt, 0, front ? 0 : Math.PI, front ? Math.PI : TURN);
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.lineCap = 'butt';
            ctx.stroke();
        });
    }

    // Uma lua que passa pela frente e por trás
    function moon(angle, distance, size, color, front) {
        if ((Math.sin(angle) > 0) !== front) return;
        disc(Math.cos(angle) * distance, Math.sin(angle) * distance * 0.22, size, color);
    }

    // ---------- Sol ----------
    const grains = list(150, 11, (random) => ({ ...spot(random, 1), size: 0.05 + random() * 0.07, phase: random() * TURN }));
    const loops = list(7, 23, (random, index) => ({ angle: index / 7 * TURN + random() * 0.5, size: 0.1 + random() * 0.12, phase: random() * TURN }));

    function sun(time) {
        const pulse = 1.55 + Math.sin(time * 0.8) * 0.05;
        glow('255, 190, 80', pulse);
        // Erupções: arcos que crescem e encolhem na beirada
        loops.forEach(({ angle, size, phase }) => {
            const height = size * (0.75 + 0.45 * Math.sin(time * 0.6 + phase));
            ctx.save();
            ctx.rotate(angle + time * 0.02);
            ctx.translate(0, -0.97);
            [[1, 'rgba(255, 120, 40, 0.5)', 0.05], [0.8, 'rgba(255, 205, 110, 0.9)', 0.02]].forEach(([part, color, width]) => {
                ctx.beginPath();
                ctx.ellipse(0, 0, size * 0.6 * part, Math.max(height, 0.02) * part * 1.5, 0, Math.PI, TURN);
                ctx.strokeStyle = color;
                ctx.lineWidth = width;
                ctx.stroke();
            });
            ctx.restore();
        });
        const base = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        base.addColorStop(0, '#fff0b8');
        base.addColorStop(0.65, '#ffc857');
        base.addColorStop(1, '#f58a2c');
        disc(0, 0, 1, base);
        inside(() => {
            // Bolhas de gás quente que sobem e descem
            grains.forEach(({ x, y, size, phase }) => {
                ctx.globalAlpha = 0.16 + 0.14 * Math.sin(time * 1.1 + phase);
                disc(x, y, size, phase > Math.PI ? '#fff6cf' : '#f07a1e');
            });
            ctx.globalAlpha = 1;
            // Manchas solares: mais frias, por isso escuras
            [[0.3, -0.25, 0.09], [0.43, -0.19, 0.045], [-0.42, 0.3, 0.07], [-0.3, 0.36, 0.035], [0.05, 0.55, 0.04]].forEach(([x, y, size]) => {
                oval(x, y, size * 1.5, size * 1.15, 'rgba(200, 85, 15, 0.75)');
                oval(x, y, size * 0.8, size * 0.6, '#5a2408');
            });
        }, time * 0.02);
    }

    // ---------- Mercúrio ----------
    const mercuryCraters = list(46, 5, (random) => ({ ...spot(random), size: 0.02 + random() ** 3 * 0.15 }));

    function mercury(time, light) {
        disc(0, 0, 1, '#a39c94');
        const spin = time * 0.03;
        inside(() => {
            list(14, 8, (random) => ({ ...spot(random), size: 0.15 + random() * 0.2 }))
                .forEach(({ x, y, size }) => oval(x, y, size, size * 0.7, 'rgba(80, 75, 72, 0.18)'));
            // Uma cratera nova, com riscos claros do impacto
            for (let i = 0; i < 14; i++) {
                const angle = i / 14 * TURN;
                const reach = 0.28 + (i * 5 % 7) * 0.05;
                line([[-0.25, -0.3], [-0.25 + Math.cos(angle) * reach, -0.3 + Math.sin(angle) * reach]], 'rgba(235, 230, 222, 0.28)', 0.02);
            }
            craters(mercuryCraters, 'rgba(92, 86, 82, 0.75)', 'rgba(222, 216, 208, 0.6)');
            disc(-0.25, -0.3, 0.07, '#e9e4dc');
            line([[0.2, -0.8], [0.32, -0.5], [0.27, -0.2], [0.42, 0.1]], 'rgba(70, 64, 60, 0.6)', 0.018); // Penhasco
        }, spin);
        shade(light);
    }

    // ---------- Vênus ----------
    const venusVolcanoes = [0.4, 1.7, 2.6, 3.9, 5.2];
    const lava = list(9, 31, (random) => {
        let { x, y } = spot(random, 0.8);
        return Array.from({ length: 6 }, () => {
            x += (random() - 0.5) * 0.25;
            y += (random() - 0.5) * 0.25;
            return [x, y];
        });
    });

    function venus(time, light) {
        glow('240, 200, 120', 1.35);
        const spin = -time * 0.025; // Vênus gira ao contrário dos outros
        venusVolcanoes.forEach((angle, index) => standing(angle + spin, () => {
            ctx.save();
            ctx.translate(0, -0.15);
            smoke(time, index * 0.37, '#e8d3a2');
            ctx.restore();
            shape([[-0.16, 0.02], [-0.035, -0.16], [0.035, -0.16], [0.16, 0.02]], '#8f5a2c');
            line([[0, -0.16], [0.015, -0.09], [-0.015, -0.04], [0.01, 0]], '#ff8a3a', 0.018);
            oval(0, -0.16, 0.036, 0.012, '#ffd06a');
        }));
        disc(0, 0, 1, '#c98f4a');
        inside(() => {
            list(16, 14, (random) => ({ ...spot(random), size: 0.1 + random() * 0.2 }))
                .forEach(({ x, y, size }) => oval(x, y, size, size * 0.6, 'rgba(120, 70, 30, 0.22)'));
            lava.forEach((points, index) => {
                line(points, 'rgba(255, 110, 40, 0.35)', 0.05);
                line(points, `rgba(255, 205, 100, ${0.65 + 0.25 * Math.sin(time * 1.4 + index)})`, 0.014);
            });
        }, spin);
        // Nuvens grossas que correm mais rápido que o chão
        inside(() => list(13, 47, (random, index) => ({ angle: random() * TURN, y: -0.85 + index * 0.14, width: 0.35 + random() * 0.3 }))
            .forEach(({ angle, y, width }) => storm((angle + time * 0.12) % TURN, y, width, 0.055, 'rgba(250, 232, 185, 0.5)')));
        shade(light);
    }

    // ---------- Terra ----------
    // Cada pedaço de terra ocupa uma fatia da beirada, para ter onde pisar
    function land(from, to, depth, seed, color) {
        const random = sequence(seed);
        const points = [];
        for (let i = 0; i <= 16; i++) {
            const angle = from + (to - from) * i / 16;
            points.push([Math.sin(angle) * 1.02, -Math.cos(angle) * 1.02]);
        }
        for (let i = 16; i >= 0; i--) {
            const angle = from + (to - from) * i / 16;
            const edge = Math.sin(i / 16 * Math.PI) ** 0.6; // As pontas encostam na água
            const reach = 1.02 - depth * edge * (0.7 + random() * 0.45);
            points.push([Math.sin(angle) * reach, -Math.cos(angle) * reach]);
        }
        shape(points, color);
    }

    // [desenho, posição na beirada, tamanho]; quem anda tem também o quanto anda
    const EARTH_PLANTS = [
        ['🌴', 0.02, 0.2], ['🌳', 0.28, 0.2], ['🌳', 0.5, 0.16], ['🌵', 0.95, 0.13], ['🌳', 1.25, 0.19], ['🌴', 1.72, 0.19],
        ['🌲', 3.95, 0.18], ['🌲', 4.12, 0.22], ['🌲', 4.3, 0.17], ['🌳', 4.62, 0.2], ['🌲', 4.98, 0.2], ['🌳', 5.2, 0.17]
    ];
    const EARTH_ANIMALS = [
        ['🐘', 0.72, 0.17, 0.09], ['🦁', 1.08, 0.11, 0.06], ['🐒', 0.4, 0.09, 0.05], ['🐢', 1.55, 0.08, 0.04],
        ['🐧', 2.75, 0.1, 0.05], ['🐧', 2.95, 0.09, 0.05], ['🐧', 3.1, 0.1, 0.04],
        ['🐇', 4.47, 0.08, 0.06], ['🐄', 4.8, 0.13, 0.06], ['🐎', 5.08, 0.14, 0.07]
    ];
    // Moitas, morros e lagos: [tipo, posição, distância do centro, tamanho]
    const earthGround = [
        ...list(26, 131, (random) => ['bush', 0.02 + random() * 0.75, 0.62 + random() * 0.33, 0.012 + random() * 0.018]),
        ...list(16, 137, (random) => ['bush', 1.28 + random() * 0.5, 0.62 + random() * 0.33, 0.012 + random() * 0.018]),
        ...list(34, 139, (random) => ['bush', 3.95 + random() * 1.3, 0.68 + random() * 0.27, 0.012 + random() * 0.02]),
        ...list(9, 149, (random) => ['dune', 0.88 + random() * 0.26, 0.78 + random() * 0.17, 0.03]),
        ['hill', 0.35, 0.72, 0.07], ['hill', 0.45, 0.7, 0.055], ['hill', 4.55, 0.74, 0.075], ['hill', 4.68, 0.72, 0.055], ['hill', 4.44, 0.71, 0.05],
        ['lake', 0.62, 0.85, 0.05], ['lake', 5.0, 0.84, 0.055]
    ];

    function ground() {
        earthGround.forEach(([kind, angle, distance, size]) => {
            ctx.save();
            ctx.rotate(angle);
            ctx.translate(0, -distance);
            if (kind === 'bush') {
                disc(0, 0, size, '#3c7d3a');
                disc(-size * 0.25, -size * 0.3, size * 0.6, '#6dba5c');
            } else if (kind === 'dune') {
                line([[-size, 0], [-size * 0.3, -size * 0.35], [size * 0.3, -size * 0.35], [size, 0]], '#bd9c50', 0.006);
            } else if (kind === 'hill') {
                shape([[-size, 0], [0, -size * 1.2], [size, 0]], '#8a8f86');
                shape([[0, -size * 1.2], [size, 0], [size * 0.15, 0]], '#6c726b');
                shape([[-size * 0.3, -size * 0.84], [0, -size * 1.2], [size * 0.3, -size * 0.84], [0, -size * 0.75]], '#ffffff');
            } else {
                oval(0, 0, size, size * 0.5, '#4aa0dc');
            }
            ctx.restore();
        });
    }

    const earthClouds = list(9, 61, (random) => ({ angle: random() * TURN, distance: 0.35 + random() * 0.62, size: 0.08 + random() * 0.07 }));

    function earth(time, light) {
        glow('120, 185, 255', 1.3);
        const spin = time * 0.05;
        EARTH_PLANTS.forEach(([text, angle, size]) => standing(angle + spin, () => {
            ctx.rotate(Math.sin(time * 1.3 + angle * 5) * 0.03); // Vento
            emoji(text, size);
        }));
        EARTH_ANIMALS.forEach(([text, angle, size, walk], index) => {
            const pace = time * 0.5 + index * 1.7;
            standing(angle + Math.sin(pace) * walk + spin, () => {
                ctx.translate(0, -Math.abs(Math.sin(time * 5 + index)) * 0.008);
                emoji(text, size, Math.cos(pace) > 0); // Os desenhos olham para a esquerda
            });
        });
        // No mar: a baleia sobe e mergulha, e o barco balança
        [[2.2, 0], [5.95, 2]].forEach(([angle, phase]) => standing(angle + spin, () => {
            ctx.translate(0, 0.16 - Math.max(Math.sin(time * 0.7 + phase), -0.2) * 0.15);
            emoji('🐋', 0.19);
        }));
        standing(3.52 + spin, () => {
            ctx.rotate(Math.sin(time * 1.6) * 0.1);
            emoji('⛵', 0.15);
        });

        disc(0, 0, 1, '#2f7fc4');
        inside(() => {
            oval(-0.1, 0.1, 0.75, 0.6, 'rgba(120, 200, 235, 0.16)');
            land(-0.15, 1.95, 0.62, 3, '#5fa84f');
            land(0.82, 1.2, 0.34, 9, '#d9bd73'); // Deserto
            land(2.5, 3.3, 0.3, 17, '#f4f8fb'); // Gelo
            land(3.75, 5.45, 0.5, 29, '#4f9a4a');
            ground();
            oval(0.02, 0.12, 0.15, 0.1, '#5fa84f', 0.5);
            oval(-0.2, 0.3, 0.07, 0.05, '#6bb35a');
        }, spin);
        earthClouds.forEach(({ angle, distance, size }) => {
            ctx.save();
            ctx.rotate(angle + time * 0.085);
            ctx.translate(0, -distance * 1.12);
            ctx.globalAlpha = 0.75;
            [[-0.9, 0.1, 0.6], [0, -0.15, 0.85], [0.9, 0.1, 0.65]].forEach(([x, y, part]) => oval(x * size, y * size, size * part, size * part * 0.6, '#ffffff'));
            ctx.restore();
        });
        // Um bando de pássaros
        for (let i = 0; i < 5; i++) {
            const flap = Math.sin(time * 7 + i) * 0.012;
            standing(-time * 0.13 - i * 0.05, () => {
                const y = -0.27 - Math.abs(i - 2) * 0.025;
                line([[-0.022, y - flap], [0, y], [0.022, y - flap]], '#f1f3f5', 0.007);
            });
        }
        shade(light);
        // A Lua
        const angle = time * 0.25;
        ctx.save();
        ctx.translate(Math.cos(angle) * 1.5, Math.sin(angle) * 1.5);
        ctx.scale(0.13, 0.13);
        disc(0, 0, 1, '#c9c9c9');
        craters([{ x: -0.3, y: -0.2, size: 0.25 }, { x: 0.35, y: 0.3, size: 0.18 }, { x: 0.2, y: -0.5, size: 0.13 }], '#a2a2a2', '#e0e0e0');
        shade(light);
        ctx.restore();
    }

    // ---------- Marte ----------
    const marsCraters = list(22, 71, (random) => ({ ...spot(random), size: 0.015 + random() ** 2 * 0.07 }));
    const marsRocks = list(26, 83, (random) => ({ angle: random() * TURN, size: 0.008 + random() * 0.018 }));

    // Jipe-robô, com as rodas no chão
    function rover(time) {
        line([[0.045, -0.06], [0.045, -0.125]], '#d8dce0', 0.01);
        shape([[0.02, -0.15], [0.075, -0.15], [0.075, -0.12], [0.02, -0.12]], '#f1f3f5');
        disc(0.066, -0.135, 0.008, '#2b2b2b');
        shape([[-0.085, -0.075], [0.08, -0.075], [0.08, -0.035], [-0.085, -0.035]], '#e6e2da');
        shape([[-0.1, -0.095], [0.01, -0.095], [0.01, -0.075], [-0.1, -0.075]], '#3f6f9e');
        [-0.065, 0, 0.065].forEach((x) => {
            disc(x, -0.02, 0.022, '#3a3a3a');
            const turn = time * 2;
            line([[x - Math.cos(turn) * 0.014, -0.02 - Math.sin(turn) * 0.014], [x + Math.cos(turn) * 0.014, -0.02 + Math.sin(turn) * 0.014]], '#b5b5b5', 0.005);
        });
    }

    function mars(time, light) {
        glow('225, 140, 95', 1.22);
        const spin = time * 0.04;
        // Monte Olimpo: largo e de encosta suave
        standing(5.6 + spin, () => {
            shape([[-0.42, 0.06], [-0.2, -0.09], [-0.07, -0.2], [0.07, -0.2], [0.2, -0.09], [0.42, 0.06]], '#a34a2c');
            shape([[-0.07, -0.2], [0.07, -0.2], [0.03, -0.17], [-0.03, -0.17]], '#6f2d1a');
        });
        marsRocks.forEach(({ angle, size }) => standing(angle + spin, () => oval(0, -size * 0.3, size * 1.4, size, '#8c4127')));
        // Redemoinhos de poeira
        [1.9, 4.2].forEach((angle, index) => standing(angle + Math.sin(time * 0.2 + index) * 0.2 + spin, () => {
            for (let i = 0; i < 8; i++) {
                oval(Math.sin(time * 4 + i * 0.8) * 0.018, -i * 0.032, 0.012 + i * 0.006, 0.012, 'rgba(236, 176, 130, 0.45)');
            }
        }));
        standing(0.35 + time * 0.07, () => rover(time)); // Anda um pouco mais que o chão

        disc(0, 0, 1, '#c4603c');
        inside(() => {
            list(12, 91, (random) => ({ ...spot(random), size: 0.12 + random() * 0.22 }))
                .forEach(({ x, y, size }, index) => oval(x, y, size, size * 0.55, index % 2 ? 'rgba(120, 48, 30, 0.28)' : 'rgba(236, 160, 110, 0.22)', index));
            craters(marsCraters, 'rgba(125, 52, 32, 0.6)', 'rgba(240, 170, 125, 0.5)');
            // Valles Marineris, um cânion enorme
            const canyon = [[-0.5, 0.08], [-0.3, 0.02], [-0.1, 0.09], [0.12, 0.04], [0.32, 0.12], [0.5, 0.08]];
            line(canyon, '#7a301c', 0.06);
            line(canyon, '#561f12', 0.025);
            land(2.75, 3.5, 0.2, 13, '#f3ece6'); // Gelo do polo
        }, spin);
        shade(light);
    }

    // ---------- Júpiter ----------
    function jupiter(time, light) {
        const moons = [[1.35, 0.9, 0.035, '#e8d27a'], [1.55, 0.6, 0.03, '#d9cfc0'], [1.8, 0.4, 0.05, '#b9a78f'], [2.05, 0.28, 0.045, '#8f8378']];
        const drawMoons = (front) => moons.forEach(([distance, speed, size, color], index) => moon(time * speed + index * 1.8, distance, size, color, front));
        drawMoons(false);
        inside(() => {
            bands(['#a98467', '#d9b897', '#f0dcc0', '#b9794f', '#f3e3cb', '#e9cba6', '#a8643f', '#efd9ba', '#cfa27c', '#e2c4a0', '#9d7a60'], time);
            const red = time * 0.18;
            [0, 1, 2, 3, 4, 5].forEach((i) => storm((red + 1 + i * 0.55) % TURN, 0.56, 0.06, 0.035, 'rgba(255, 248, 235, 0.8)'));
            // Grande Mancha Vermelha
            storm(red % TURN, 0.33, 0.27, 0.15, '#f0d3b3');
            storm(red % TURN, 0.33, 0.22, 0.115, '#c4553a');
            storm(red % TURN, 0.33, 0.14, 0.065, '#d9775a');
            storm(red % TURN, 0.33, 0.06, 0.025, '#b04630');
            // Redemoinhos nas bordas das faixas
            for (let i = 0; i < 9; i++) storm((i * 0.7 - time * 0.22 + 60 * TURN) % TURN, -0.28 + (i % 2) * 0.03, 0.07, 0.028, 'rgba(255, 244, 225, 0.45)');
        });
        // Raios no lado escuro
        for (let i = 0; i < 3; i++) {
            if (Math.sin(time * (1.7 + i * 0.6) + i * 2) < 0.97) continue;
            disc(-Math.cos(light + i * 0.4 - 0.4) * 0.7, -Math.sin(light + i * 0.4 - 0.4) * 0.7, 0.07, 'rgba(200, 225, 255, 0.8)');
        }
        shade(light);
        drawMoons(true);
    }

    // ---------- Saturno ----------
    const saturnRings = [
        [1.28, 0.1, 'rgba(150, 132, 100, 0.45)'], [1.42, 0.15, 'rgba(214, 190, 142, 0.85)'], [1.58, 0.15, 'rgba(240, 220, 175, 0.92)'],
        [1.7, 0.07, 'rgba(205, 180, 135, 0.85)'], [1.87, 0.16, 'rgba(222, 200, 155, 0.8)'], [2.0, 0.05, 'rgba(180, 160, 120, 0.6)'], [2.1, 0.012, 'rgba(230, 215, 180, 0.7)']
    ];
    const ringIce = list(110, 101, (random) => ({ angle: random() * TURN, distance: 1.36 + random() * 0.64, size: 0.005 + random() * 0.01 }));

    function saturn(time, light) {
        const tilt = 0.34;
        const ice = (front) => ringIce.forEach(({ angle, distance, size }) => {
            const place = angle + time * 0.35 / distance ** 1.5; // Os de dentro são mais rápidos
            if ((Math.sin(place) > 0) !== front || Math.abs(distance - 1.765) < 0.03) return;
            disc(Math.cos(place) * distance, Math.sin(place) * distance * tilt, size, '#ffffff');
        });
        ctx.save();
        ctx.rotate(-0.3);
        ringHalf(saturnRings, tilt, false);
        ice(false);
        inside(() => {
            bands(['#b59a63', '#d8bf87', '#ead9a8', '#dcc48c', '#f0e2b8', '#e3cd98', '#cdb177', '#e6d3a0', '#bfa26a'], time, 0.008);
            for (let i = 0; i < 4; i++) storm((i * 1.5 + time * 0.2) % TURN, 0.45, 0.07, 0.02, 'rgba(255, 250, 230, 0.6)');
            // O hexágono do polo norte, visto de lado
            ctx.save();
            ctx.translate(0, -0.86);
            ctx.scale(1, 0.3);
            ctx.rotate(time * 0.15);
            shape(Array.from({ length: 6 }, (_, i) => [Math.cos(i / 6 * TURN) * 0.3, Math.sin(i / 6 * TURN) * 0.3]), '#8d7444');
            disc(0, 0, 0.12, '#6d5731');
            ctx.restore();
            ctx.beginPath(); // Sombra dos anéis
            ctx.ellipse(0, -0.06, 1.35, 1.35 * tilt, 0, 0, Math.PI);
            ctx.strokeStyle = 'rgba(70, 52, 25, 0.35)';
            ctx.lineWidth = 0.07;
            ctx.stroke();
        });
        shade(light + 0.3);
        ringHalf(saturnRings, tilt, true);
        ice(true);
        ctx.restore();
    }

    // ---------- Urano ----------
    const haze = list(40, 113, (random) => ({ ...spot(random, 0.92), size: 0.005 + random() * 0.009, phase: random() * TURN }));

    function uranus(time, light) {
        glow('170, 230, 235', 1.25);
        const rings = [[1.42, 0.008, 'rgba(210, 225, 230, 0.5)'], [1.5, 0.008, 'rgba(210, 225, 230, 0.55)'], [1.62, 0.02, 'rgba(225, 238, 242, 0.75)']];
        ctx.save();
        ctx.rotate(98 * Math.PI / 180); // Urano gira praticamente deitado
        ringHalf(rings, 0.24, false);
        inside(() => {
            bands(['#8fcdd6', '#a6dde2', '#b7e7ea', '#c2edee', '#b4e5e9', '#a2dae0', '#8cc9d3'], time, 0.006);
            oval(0, -0.95, 0.65, 0.3, 'rgba(240, 253, 253, 0.55)'); // Calota clara do polo
            for (let i = 0; i < 4; i++) storm((i * 1.7 + time * 0.25) % TURN, -0.35 + i * 0.22, 0.12, 0.016, 'rgba(255, 255, 255, 0.65)');
        });
        ctx.restore();
        // Cristais de gelo que brilham na névoa
        haze.forEach(({ x, y, size, phase }) => {
            ctx.globalAlpha = Math.max(Math.sin(time * 1.5 + phase), 0) * 0.9;
            line([[x - size * 2, y], [x + size * 2, y]], '#ffffff', size * 0.5);
            line([[x, y - size * 2], [x, y + size * 2]], '#ffffff', size * 0.5);
        });
        ctx.globalAlpha = 1;
        shade(light);
        ctx.save();
        ctx.rotate(98 * Math.PI / 180);
        ringHalf(rings, 0.24, true);
        ctx.restore();
    }

    // ---------- Netuno ----------
    const winds = list(26, 127, (random) => ({ angle: random() * TURN, y: -0.85 + random() * 1.7, width: 0.1 + random() * 0.2, speed: 0.5 + random() * 0.7 }));

    function neptune(time, light) {
        glow('100, 140, 255', 1.28);
        inside(() => {
            bands(['#2f4fae', '#3d62c8', '#4c74dc', '#3f66cf', '#5580e6', '#4570d8', '#375bc0', '#2c4aa6'], time * 2, 0.014);
            const dark = (time * 0.3) % TURN;
            storm(dark, 0.22, 0.24, 0.12, '#24408f');
            storm(dark, 0.23, 0.15, 0.065, '#1a3073');
            storm((dark + 0.05) % TURN, 0.36, 0.2, 0.018, 'rgba(255, 255, 255, 0.85)');
            // Nuvens esticadas pelo vento
            winds.forEach(({ angle, y, width, speed }) => storm((angle + time * speed) % TURN, y, width, 0.009, 'rgba(235, 243, 255, 0.7)'));
        });
        shade(light);
    }

    const painters = { sun, mercury, venus, earth, mars, jupiter, saturn, uranus, neptune };

    return {
        // Desenha o astro "id" no ponto x, y da tela, com este raio
        draw(context, id, x, y, radius, time, light) {
            ctx = context;
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(radius, radius);
            painters[id](time, light);
            ctx.restore();
        }
    };
})();
