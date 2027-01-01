// Laboratório: gravidade 2D. Todos os objetos se atraem pela lei de Newton, inclusive as estrelas,
// e quem se encosta vira um só. Massas, tamanhos e tempo foram escolhidos para caber na tela.
(function () {
    const count = document.getElementById('count');
    const kindSelect = document.getElementById('kind');
    const sceneSelect = document.getElementById('scene');
    const gridButton = document.getElementById('grid');
    const arrowsButton = document.getElementById('arrows');
    const launchButton = document.getElementById('launch');

    const VIEW = 300;           // O menor lado da tela mostra de -VIEW a +VIEW
    const STEP = 1 / 240;       // Passo fixo da física, em segundos
    const MAX_BODIES = 120;     // Todos se puxam entre si, então a conta cresce rápido
    const MAX_DISTANCE = 2500;  // Quem passa daqui se perdeu no espaço
    const SOFT = 15 ** 2;       // No caos, ninguém se encosta: de perto, a força para de crescer
    const STAR_MASS = 300000;   // A partir daqui, o objeto brilha
    const LAUNCH = 2;           // Velocidade do lançamento por unidade puxada
    const KINDS = { asteroid: 300, planet: 4000, giant: 20000, star: 2500000 };
    const TURN = Math.PI * 2;
    const [BLUE, GOLD, WHITE] = ['#8fc1ee', '#ffd97a', '#f1f3f5'];
    const COLORS = ['#8fc1ee', '#5b9bd5', '#f1f3f5', '#b5d8f7', '#7fa8c9'];

    let bodies = [];
    let flashes = []; // Clarões e pedacinhos das colisões
    let created = 0;
    let collisions = 0;
    let camera = { x: 0, y: 0 };
    let scale = 1;
    let pending = 0;
    let clock = 0;         // Tempo da cena
    let touched = false;   // Alguém criou objetos ou mudou a gravidade
    let trailLength = 70;  // Pontos do rastro
    let aim = null; // Lançamento com o mouse, em coordenadas do espaço

    const lab = createLab({ onResize: resize, onFrame: frame });
    const { canvas, ctx } = lab;
    const gravity = () => lab.value('attraction') / 100;
    const radiusOf = (mass) => 0.42 * mass ** 0.25;
    const isOn = (button) => button.getAttribute('aria-pressed') === 'true';

    // ---------- Objetos ----------
    function addBody(mass, x, y, vx, vy) {
        const body = { mass, radius: radiusOf(mass), x, y, vx, vy, ax: 0, ay: 0, id: created, trail: [], group: 0,
            color: mass >= STAR_MASS ? GOLD : COLORS[created % COLORS.length] };
        created++;
        bodies.push(body);
        return body;
    }

    function centerOfMass(list = bodies) {
        const center = { mass: 0, x: 0, y: 0, vx: 0, vy: 0 };
        list.forEach((body) => {
            center.mass += body.mass;
            ['x', 'y', 'vx', 'vy'].forEach((key) => { center[key] += body[key] * body.mass; });
        });
        if (center.mass) ['x', 'y', 'vx', 'vy'].forEach((key) => { center[key] /= center.mass; });
        return center;
    }

    // Tira o movimento do conjunto, para ele não sair da tela. Entre os objetos, nada muda
    function steady() {
        const { vx, vy } = centerOfMass();
        bodies.forEach((body) => {
            body.vx -= vx;
            body.vy -= vy;
        });
        accelerate();
        showCount();
    }

    // Órbita circular em volta de quem mais puxa naquele ponto. Se ninguém domina, em volta de todos
    function addInOrbit(mass, x, y) {
        let total = 0;
        let strongest = 0;
        let center = null;
        bodies.forEach((body) => {
            const pull = body.mass / Math.max((body.x - x) ** 2 + (body.y - y) ** 2, 1);
            total += pull;
            if (pull > strongest) {
                strongest = pull;
                center = body;
            }
        });
        if (!center) return addBody(mass, x, y, 0, 0);
        if (strongest < total * 0.8) center = centerOfMass();

        const dx = x - center.x;
        const dy = y - center.y;
        const distance = Math.max(Math.hypot(dx, dy), 1);
        const speed = Math.sqrt(gravity() * (center.mass + mass) / distance);
        return addBody(mass, x, y, center.vx - dy / distance * speed, center.vy + dx / distance * speed);
    }

    // ---------- Cenas ----------
    const around = (distance, angle) => [Math.cos(angle) * distance, Math.sin(angle) * distance];

    const SCENES = {
        planets() {
            addBody(KINDS.star * 2, 0, 0, 0, 0);
            [[75, 0.4], [115, 2.6], [280, 5.6]].forEach(([distance, angle]) => addInOrbit(KINDS.planet, ...around(distance, angle)));
            const giant = addInOrbit(KINDS.giant, ...around(185, 4.4));
            // Uma lua em volta do gigante. Gira ao contrário dele, como Tritão em volta de Netuno:
            // tão perto da estrela, no mesmo sentido ela cairia em segundos
            const speed = Math.sqrt(gravity() * giant.mass / 11);
            addBody(KINDS.asteroid, giant.x + 11, giant.y, giant.vx, giant.vy - speed);
        },
        stars() {
            const speed = Math.sqrt(gravity() * KINDS.star / 180); // As duas a 90 uma da outra
            addBody(KINDS.star, -45, 0, 0, -speed);
            addBody(KINDS.star, 45, 0, 0, speed);
            addInOrbit(KINDS.planet, ...around(225, 1));
            addInOrbit(KINDS.giant, ...around(280, 3.8)).ring = true;
        },
        cloud() {
            const total = 90;
            const mass = 15000;
            for (let i = 0; i < total; i++) {
                const distance = 270 * Math.sqrt(Math.random());
                const angle = Math.random() * Math.PI * 2;
                // Gira devagar demais para se sustentar: a nuvem cai para o centro
                const turn = 0.5 * Math.sqrt(gravity() * total * mass / 270 ** 3) * distance;
                addBody(mass * (0.3 + Math.random() * 1.4), ...around(distance, angle),
                    -Math.sin(angle) * turn, Math.cos(angle) * turn);
            }
        },
        // Solução descoberta por Cris Moore em 1993: três massas iguais, uma atrás da outra
        eight() {
            const mass = 3000000;
            const size = 200;
            const speed = Math.sqrt(gravity() * mass / size);
            const [x, y, vx, vy] = [0.97000436 * size, -0.24308753 * size, -0.93240737 * speed, -0.86473146 * speed];
            addBody(mass, x, y, -vx / 2, -vy / 2);
            addBody(mass, -x, -y, -vx / 2, -vy / 2).color = BLUE;
            addBody(mass, 0, 0, vx, vy).color = WHITE;
        },
        // Os números vieram de uma busca: a sonda sai presa à estrela e só escapa por causa do planeta
        sling() {
            const [star, planet, distance, angle] = [5000000, 250000, 200, 4.327];
            const speed = Math.sqrt((star + planet) / distance);
            addBody(star, 0, 0, 0, 0);
            addBody(planet, ...around(distance, angle), -Math.sin(angle) * speed, Math.cos(angle) * speed).color = '#5b9bd5';
            Object.assign(addBody(1, -90, 0, 0, -307), { probe: true, color: GOLD });
        },
        // Dois sistemas que não se enxergam. O segundo começa com uma estrela meio ponto para o lado
        chaos() {
            [0, 0.5].forEach((shift, group) => {
                [[146, 67, -9, 81], [-63, 136, -12, -2], [-83, -109, 7, 1]].forEach(([x, y, vx, vy], index) => {
                    const body = addBody(1500000, x + (index ? 0 : shift), y, vx, vy);
                    Object.assign(body, { group, color: group ? GOLD : BLUE });
                });
            });
        }
    };
    // O que cada cena muda: velocidade inicial e tamanho do rastro
    const SETUP = { eight: [100, 220], sling: [40, 400], chaos: [150, 130] };

    function reset() {
        const scene = sceneSelect.value;
        const [speed, trail] = SETUP[scene] || [100, 70];
        bodies = [];
        flashes = [];
        created = 0;
        collisions = 0;
        pending = 0;
        clock = 0;
        touched = false;
        aim = null;
        trailLength = trail;
        camera = { x: 0, y: 0 };
        lab.setValue('attraction', 100);
        lab.setValue('speed', speed);
        // No caos, um objeto a mais em um dos sistemas estragaria a comparação
        document.querySelectorAll('[data-create]').forEach((element) => { element.hidden = scene === 'chaos'; });
        launchButton.hidden = scene === 'chaos' || !window.matchMedia('(any-pointer: coarse)').matches;
        SCENES[scene]();
        steady();
        camera.x = centerOfMass().x;
        camera.y = centerOfMass().y;
        draw();
    }

    // Estilingue e caos têm fim: recomeçam sozinhos, se ninguém mexeu
    function restartWhenOver() {
        if (touched) return;
        const probe = bodies.find((body) => body.probe);
        const over = sceneSelect.value === 'sling' ? !probe || Math.hypot(probe.x, probe.y) > 650
            : sceneSelect.value === 'chaos' && clock > 38;
        if (!over) return;
        const speed = lab.value('speed');
        reset();
        lab.setValue('speed', speed);
    }

    // ---------- Física ----------
    // Serve para os objetos de verdade e para a previsão do lançamento
    function accelerate(list = bodies) {
        const strength = gravity();
        const soft = sceneSelect.value === 'chaos' ? SOFT : 0;
        list.forEach((body) => {
            body.ax = 0;
            body.ay = 0;
        });
        for (let i = 0; i < list.length; i++) {
            const a = list[i];
            for (let j = i + 1; j < list.length; j++) {
                const b = list[j];
                if (a.group !== b.group) continue;
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const squared = Math.max(dx * dx + dy * dy, 1) + soft;
                const pull = strength / (squared * Math.sqrt(squared));
                // Ação e reação: a mesma força nos dois, e o mais leve acelera mais
                a.ax += dx * pull * b.mass;
                a.ay += dy * pull * b.mass;
                b.ax -= dx * pull * a.mass;
                b.ay -= dy * pull * a.mass;
            }
        }
    }

    // O maior absorve o menor. A massa se soma, e a quantidade de movimento se mantém
    function merge(a, b) {
        const [big, small] = a.mass >= b.mass ? [a, b] : [b, a];
        const mass = big.mass + small.mass;
        ['x', 'y', 'vx', 'vy'].forEach((key) => {
            big[key] = (big[key] * big.mass + small[key] * small.mass) / mass;
        });
        big.mass = mass;
        big.radius = radiusOf(mass);
        if (mass >= STAR_MASS && big.color !== WHITE && big.color !== BLUE) big.color = GOLD; // Juntou massa e acendeu
        small.gone = true;
        const amount = Math.min(4 + Math.round(small.radius * 2), 24);
        const sparks = Array.from({ length: amount }, () => [Math.random() * TURN, (0.4 + Math.random()) * (12 + small.radius * 5)]);
        flashes.push({ x: small.x, y: small.y, size: small.radius, age: 0, sparks });
        collisions++;
    }

    function collide() {
        if (sceneSelect.value === 'chaos') return;
        let changed = false;
        for (let i = 0; i < bodies.length; i++) {
            for (let j = i + 1; j < bodies.length && !bodies[i].gone; j++) {
                const a = bodies[i];
                const b = bodies[j];
                if (b.gone || (a.x - b.x) ** 2 + (a.y - b.y) ** 2 > (a.radius + b.radius) ** 2) continue;
                merge(a, b);
                changed = true;
            }
        }
        if (changed) {
            bodies = bodies.filter((body) => !body.gone);
            accelerate();
            showCount();
        }
    }

    // Meio empurrão, anda, meio empurrão: assim as órbitas não ganham nem perdem energia com o tempo
    function move(list) {
        list.forEach((body) => {
            body.vx += body.ax * STEP / 2;
            body.vy += body.ay * STEP / 2;
            body.x += body.vx * STEP;
            body.y += body.vy * STEP;
        });
        accelerate(list);
        list.forEach((body) => {
            body.vx += body.ax * STEP / 2;
            body.vy += body.ay * STEP / 2;
        });
    }

    function step() {
        move(bodies);
        collide();
        clock += STEP;
    }

    // Como em um estilingue: puxa para um lado, e o objeto sai para o outro
    const launchSpeed = ({ x, y, toX, toY }) => [(x - toX) * LAUNCH, (y - toY) * LAUNCH];

    // Faz a mesma conta em uma cópia, para mostrar por onde o lançamento vai passar.
    // Com muitos objetos, só os 20 maiores entram, e a previsão vira aproximada
    function predict() {
        const mass = KINDS[kindSelect.value];
        const list = [...bodies].sort((a, b) => b.mass - a.mass).slice(0, 20).map((body) => ({ ...body }));
        const [startX, startY] = launchSpeed(aim);
        const mine = { mass, radius: radiusOf(mass), group: 0, x: aim.x, y: aim.y, vx: startX, vy: startY };
        list.push(mine);
        const { vx, vy } = centerOfMass(list); // O lançamento também passa por steady()
        list.forEach((body) => {
            body.vx -= vx;
            body.vy -= vy;
        });
        accelerate(list);
        const points = [[mine.x, mine.y]];
        for (let i = 1; i <= 3 / STEP; i++) {
            move(list);
            if (i % 6 === 0) points.push([mine.x, mine.y]);
            const hit = list.some((body) => body !== mine && Math.hypot(body.x - mine.x, body.y - mine.y) < body.radius + mine.radius);
            if (hit) return { points: [...points, [mine.x, mine.y]], hit };
        }
        return { points, hit: false };
    }

    function removeLost() {
        const near = bodies.filter((body) => Math.hypot(body.x - camera.x, body.y - camera.y) < MAX_DISTANCE);
        if (near.length === bodies.length) return;
        bodies = near;
        steady();
    }

    // ---------- Desenho ----------
    function circle(x, y, radius, color) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
    }

    // Os pequenos aparecem um pouco maiores do que são, para dar para ver
    const lookOf = ({ radius, mass }) => {
        if (mass >= STAR_MASS) return radius;
        return radius * (mass >= 1500 && mass < 12000 ? 2 : 1.5);
    };

    function drawStar({ x, y, radius, color }) {
        const glow = ctx.createRadialGradient(x, y, radius * 0.6, x, y, radius * 2.6);
        glow.addColorStop(0, color);
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = 0.45;
        circle(x, y, radius * 2.6, glow);
        ctx.globalAlpha = 1;
        circle(x, y, radius, color);
        circle(x - radius * 0.15, y - radius * 0.15, radius * 0.6, 'rgba(255, 255, 255, 0.55)');
    }

    function drawBody(body, light) {
        const { x, y, mass, color } = body;
        if (mass >= STAR_MASS) {
            drawStar(body);
            return;
        }
        const size = lookOf(body);
        if (body.probe) {
            const angle = Math.atan2(body.vy, body.vx);
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(angle);
            ctx.fillStyle = '#5b9bd5'; // Painéis solares
            ctx.fillRect(-2, -11, 4, 22);
            circle(0, 0, 4.5, WHITE);
            ctx.restore();
            return;
        }
        if (mass < 1500) { // Asteroide: contorno irregular, sempre o mesmo para cada um
            ctx.beginPath();
            for (let i = 0; i < 7; i++) {
                const reach = size * (0.85 + 0.35 * Math.abs(Math.sin(body.id * 7 + i * 2.4)));
                ctx.lineTo(x + Math.cos(i / 7 * TURN) * reach, y + Math.sin(i / 7 * TURN) * reach);
            }
            ctx.fillStyle = '#b9c0c7';
            ctx.fill();
            return;
        }
        circle(x, y, size, color);
        if (mass >= 12000) { // Gigante: faixas
            ctx.strokeStyle = 'rgba(29, 53, 77, 0.55)';
            ctx.lineWidth = size * 0.22;
            [-0.4, 0.25].forEach((place) => {
                const half = Math.sqrt(1 - place ** 2) * size * 0.96;
                ctx.beginPath();
                ctx.moveTo(x - half, y + place * size);
                ctx.lineTo(x + half, y + place * size);
                ctx.stroke();
            });
        }
        if (light) { // Noite no lado oposto à estrela
            const away = Math.atan2(y - light.y, x - light.x);
            ctx.beginPath();
            ctx.arc(x, y, size, away - Math.PI / 2, away + Math.PI / 2);
            ctx.fillStyle = 'rgba(10, 16, 24, 0.6)';
            ctx.fill();
        }
        if (body.ring) {
            ctx.beginPath();
            ctx.ellipse(x, y, size * 2, size * 0.6, -0.35, -0.35, Math.PI + 0.35); // Passa na frente
            ctx.strokeStyle = '#ffd97a';
            ctx.lineWidth = 1.6;
            ctx.stroke();
        }
    }

    // A malha é puxada para perto de cada objeto: quanto mais massa, mais ela se aperta
    function drawGrid() {
        const small = lab.width < 500;
        const cell = small ? 40 : 30;
        const part = small ? cell : cell / 2;
        const pulls = [...bodies].sort((a, b) => b.mass - a.mass).slice(0, small ? 15 : 40)
            .map((body) => [body.x, body.y, (0.42 * body.mass ** 0.35) ** 2]);
        const halfWidth = lab.width / scale / 2 + cell * 2;
        const halfHeight = lab.height / scale / 2 + cell * 2;
        const first = (value) => Math.floor(value / cell) * cell;
        const point = (x, y) => {
            let sumX = 0;
            let sumY = 0;
            let total = 0;
            pulls.forEach(([bodyX, bodyY, reach]) => {
                const dx = bodyX - x;
                const dy = bodyY - y;
                const weight = reach / (dx * dx + dy * dy + reach);
                sumX += dx * weight;
                sumY += dy * weight;
                total += weight;
            });
            const share = 0.6 / Math.max(total, 1);
            ctx.lineTo(x + sumX * share, y + sumY * share);
        };
        const [left, right] = [first(camera.x - halfWidth), camera.x + halfWidth];
        const [top, bottom] = [first(camera.y - halfHeight), camera.y + halfHeight];
        ctx.beginPath();
        for (let x = left; x <= right; x += cell) {
            ctx.moveTo(x, top - cell);
            for (let y = top; y <= bottom; y += part) point(x, y);
        }
        for (let y = top; y <= bottom; y += cell) {
            ctx.moveTo(left - cell, y);
            for (let x = left; x <= right; x += part) point(x, y);
        }
        ctx.strokeStyle = 'rgba(91, 155, 213, 0.32)';
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    function drawArrow(body, x, y, length, color) {
        const size = Math.hypot(x, y);
        if (size < 0.01 || length < 3) return;
        const [dx, dy] = [x / size, y / size];
        const start = lookOf(body) + 2;
        const [fromX, fromY] = [body.x + dx * start, body.y + dy * start];
        const [toX, toY] = [fromX + dx * length, fromY + dy * length];
        ctx.beginPath();
        ctx.moveTo(fromX, fromY);
        ctx.lineTo(toX, toY);
        ctx.moveTo(toX - dx * 7 - dy * 5, toY - dy * 7 + dx * 5);
        ctx.lineTo(toX, toY);
        ctx.lineTo(toX - dx * 7 + dy * 5, toY - dy * 7 - dx * 5);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.stroke();
    }

    function drawTrails() {
        // O rastro some aos poucos: quatro trechos, do mais apagado ao mais forte
        ctx.lineWidth = 1.5;
        bodies.forEach(({ trail, color }) => {
            ctx.strokeStyle = color;
            const part = Math.ceil(trail.length / 4);
            for (let i = 0; i < 4; i++) {
                const points = trail.slice(i * part, (i + 1) * part + 1);
                if (points.length < 2) continue;
                ctx.globalAlpha = 0.15 * (i + 1);
                ctx.beginPath();
                points.forEach(([x, y]) => ctx.lineTo(x, y));
                ctx.stroke();
            }
        });
        ctx.globalAlpha = 1;
    }

    function drawFlashes() {
        flashes.forEach(({ x, y, size, age, sparks }) => {
            ctx.globalAlpha = 0.8 * (1 - age) ** 2;
            circle(x, y, size * (1.5 + age * 2), '#ffe9b0');
            ctx.globalAlpha = 0.7 * (1 - age);
            ctx.strokeStyle = WHITE;
            ctx.beginPath();
            ctx.arc(x, y, size * (1.5 + 4 * age) + 14 * age, 0, TURN);
            ctx.stroke();
            ctx.globalAlpha = 1 - age;
            sparks.forEach(([angle, speed]) => {
                const reach = size + speed * (1 - (1 - age) ** 2);
                circle(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 2 * (1 - age) + 0.5, GOLD);
            });
        });
        ctx.globalAlpha = 1;
    }

    function drawAim() {
        const { points, hit } = predict();
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 6]);
        ctx.beginPath();
        points.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.stroke();
        ctx.setLineDash([]);
        if (hit) { // Vai bater
            const [x, y] = points[points.length - 1];
            ctx.strokeStyle = '#ff8f80';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(x - 7, y - 7);
            ctx.lineTo(x + 7, y + 7);
            ctx.moveTo(x + 7, y - 7);
            ctx.lineTo(x - 7, y + 7);
            ctx.stroke();
        }
        ctx.strokeStyle = WHITE; // O elástico, até o ponto puxado
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(aim.x, aim.y);
        ctx.lineTo(aim.toX, aim.toY);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(aim.toX, aim.toY, 6, 0, TURN);
        ctx.stroke();
        circle(aim.x, aim.y, Math.max(radiusOf(KINDS[kindSelect.value]), 4), WHITE);
    }

    function draw() {
        if (!lab.width) return;
        ctx.clearRect(0, 0, lab.width, lab.height);
        ctx.save();
        ctx.translate(lab.width / 2, lab.height / 2);
        ctx.scale(scale, scale);
        ctx.translate(-camera.x, -camera.y);
        if (isOn(gridButton)) drawGrid();
        drawTrails();
        const stars = bodies.filter((body) => body.mass >= STAR_MASS);
        const light = stars.length ? stars.reduce((a, b) => (b.mass > a.mass ? b : a)) : null;
        bodies.forEach((body) => drawBody(body, light));
        drawFlashes();
        if (isOn(arrowsButton)) {
            [...bodies].sort((a, b) => b.mass - a.mass).slice(0, 25).forEach((body) => {
                drawArrow(body, body.vx, body.vy, Math.min(Math.hypot(body.vx, body.vy) * 0.14, 60), WHITE);
                drawArrow(body, body.ax, body.ay, Math.min(Math.sqrt(Math.hypot(body.ax, body.ay)) * 1.4, 60), GOLD);
            });
        }
        if (aim) drawAim();
        ctx.restore();

        if (isOn(arrowsButton)) {
            ctx.font = '14px Lato, sans-serif';
            ctx.textAlign = 'left';
            ctx.fillStyle = WHITE;
            ctx.fillText('Branco: para onde vai', 12, 22);
            ctx.fillStyle = GOLD;
            ctx.fillText('Dourado: para onde é puxado', 12, 42);
        }
    }

    function resize() {
        scale = Math.min(lab.width, lab.height) / (VIEW * 2);
        draw();
    }

    function frame(time) {
        const elapsed = Math.max(time, 0); // O primeiro quadro pode vir negativo
        if (aim) return; // O espaço espera a mira
        pending += elapsed * lab.value('speed') / 100;
        while (pending >= STEP) {
            step();
            pending -= STEP;
        }
        removeLost();

        // A câmera segue o centro de massa com calma
        const center = centerOfMass();
        const follow = 1 - Math.exp(-elapsed * 2);
        camera.x += (center.x - camera.x) * follow;
        camera.y += (center.y - camera.y) * follow;

        bodies.forEach((body) => {
            body.trail.push([body.x, body.y]);
            if (body.trail.length > trailLength) body.trail.shift();
        });
        flashes.forEach((flash) => { flash.age += elapsed * 1.4; });
        flashes = flashes.filter((flash) => flash.age < 1);
        restartWhenOver();
        showCount();
        draw();
    }

    // ---------- Controles ----------
    function showCount() {
        const scene = sceneSelect.value;
        const probe = bodies.find((body) => body.probe);
        let text = `${bodies.length === 1 ? '1 objeto' : `${bodies.length} objetos`}. Colisões: ${collisions}.`;
        if (scene === 'chaos' && bodies.length === 6) {
            const apart = Math.max(...[0, 1, 2].map((i) => Math.hypot(bodies[i].x - bodies[i + 3].x, bodies[i].y - bodies[i + 3].y)));
            text = `Dois sistemas quase iguais, um azul e um dourado. Diferença no início: 0,5. Agora: ${apart.toFixed(1).replace('.', ',')}.`;
        } else if (scene === 'sling' && probe) {
            const star = bodies[0];
            let depth = 0;
            bodies.forEach((body) => { if (body !== probe) depth += body.mass / Math.hypot(body.x - probe.x, body.y - probe.y); });
            const escape = Math.sqrt(2 * gravity() * depth);
            const share = Math.round(Math.hypot(probe.vx - star.vx, probe.vy - star.vy) / escape * 100);
            text = gravity() ? `A sonda está a ${share}% da velocidade de fuga. Acima de 100%, a estrela não a segura mais.` : 'Sem gravidade, a sonda segue em linha reta.';
        }
        if (count.textContent !== text) count.textContent = text;
    }

    // Prepara o lugar de mais um: no limite, sai o mais leve
    function makeRoom() {
        if (bodies.length < MAX_BODIES) return;
        const lightest = bodies.reduce((a, b) => (b.mass < a.mass ? b : a));
        bodies = bodies.filter((body) => body !== lightest);
    }

    function create(x, y, vx, vy) {
        const kind = kindSelect.value;
        const body = vx === undefined ? addInOrbit(KINDS[kind], x, y) : addBody(KINDS[kind], x, y, vx, vy);
        if (kind === 'giant') body.ring = true;
    }

    function finishAdding() {
        touched = true;
        collide(); // Nasceu encostado em alguém
        steady();
        draw();
    }

    function place(event) {
        const { x, y } = lab.point(event);
        return {
            x: (x - lab.width / 2) / scale + camera.x,
            y: (y - lab.height / 2) / scale + camera.y
        };
    }

    function createAt(x, y) {
        makeRoom();
        create(x, y);
        finishAdding();
    }

    // Com o mouse, arrastar lança o objeto. No toque, arrastar rola a página, a não ser com o botão "Lançar" ligado
    let launched = false;
    canvas.addEventListener('pointerdown', (event) => {
        launched = false;
        if (aim || event.button !== 0 || sceneSelect.value === 'chaos') return;
        if (event.pointerType !== 'mouse' && !isOn(launchButton)) return;
        const start = place(event);
        aim = { ...start, toX: start.x, toY: start.y, pointer: event.pointerId };
    });
    window.addEventListener('pointermove', (event) => {
        if (!aim || event.pointerId !== aim.pointer) return;
        const { x, y } = place(event);
        aim.toX = x;
        aim.toY = y;
        draw();
    });
    window.addEventListener('pointerup', (event) => {
        if (!aim || event.pointerId !== aim.pointer) return;
        const { x, y, toX, toY } = aim;
        const speed = launchSpeed(aim);
        aim = null;
        if (Math.hypot(toX - x, toY - y) * scale > 8) {
            launched = true; // O clique que vem em seguida não cria outro
            makeRoom();
            create(x, y, ...speed);
            finishAdding();
        } else {
            draw();
        }
    });
    window.addEventListener('pointercancel', () => { aim = null; });
    canvas.addEventListener('click', (event) => {
        if (launched) {
            launched = false;
            return;
        }
        if (sceneSelect.value === 'chaos') return;
        const { x, y } = place(event);
        createAt(x, y);
    });

    // Para quem usa teclado: nasce em um lugar sorteado
    document.getElementById('add').addEventListener('click', () => {
        const [x, y] = around(70 + Math.random() * 200, Math.random() * Math.PI * 2);
        createAt(camera.x + x, camera.y + y);
    });
    document.getElementById('attraction').addEventListener('input', () => {
        touched = true;
        accelerate();
        draw();
    });

    function toggle(button, on = !isOn(button)) {
        button.setAttribute('aria-pressed', String(on));
        canvas.style.touchAction = isOn(launchButton) ? 'none' : '';
        draw();
    }
    [gridButton, arrowsButton, launchButton].forEach((button) => button.addEventListener('click', () => {
        toggle(button);
        if (isOn(button)) canvas.scrollIntoView({ block: 'nearest' }); // No celular, o quadro fica acima dos botões
    }));

    // Botões da explicação
    document.querySelectorAll('[data-scene]').forEach((button) => button.addEventListener('click', () => {
        canvas.scrollIntoView({ block: 'nearest' }); // No celular, o quadro está longe
        sceneSelect.value = button.dataset.scene;
        toggle(arrowsButton, button.hasAttribute('data-arrows'));
        reset();
    }));
    sceneSelect.addEventListener('change', reset);
    document.getElementById('reset').addEventListener('click', reset);

    lab.start();
    reset();
})();
