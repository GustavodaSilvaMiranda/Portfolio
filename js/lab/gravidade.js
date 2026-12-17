// Laboratório: gravidade 2D. Todos os objetos se atraem pela lei de Newton, inclusive as estrelas,
// e quem se encosta vira um só. Massas, tamanhos e tempo foram escolhidos para caber na tela.
(function () {
    const count = document.getElementById('count');
    const kindSelect = document.getElementById('kind');
    const sceneSelect = document.getElementById('scene');

    const VIEW = 300;           // O menor lado da tela mostra de -VIEW a +VIEW
    const STEP = 1 / 240;       // Passo fixo da física, em segundos
    const MAX_BODIES = 120;     // Todos se puxam entre si, então a conta cresce rápido
    const MAX_DISTANCE = 2500;  // Quem passa daqui se perdeu no espaço
    const TRAIL = 70;           // Pontos do rastro
    const STAR_MASS = 300000;   // A partir daqui, o objeto brilha
    const LAUNCH = 2;           // Velocidade do lançamento por unidade arrastada
    const KINDS = { asteroid: 300, planet: 4000, giant: 20000, star: 2500000 };
    const COLORS = ['#8fc1ee', '#5b9bd5', '#f1f3f5', '#b5d8f7', '#7fa8c9'];

    let bodies = [];
    let flashes = []; // Anéis de luz das colisões
    let created = 0;
    let collisions = 0;
    let camera = { x: 0, y: 0 };
    let scale = 1;
    let pending = 0;
    let aim = null; // Lançamento com o mouse, em coordenadas do espaço

    const lab = createLab({ onResize: resize, onFrame: frame });
    const { canvas, ctx } = lab;
    const gravity = () => lab.value('attraction') / 100;
    const radiusOf = (mass) => 0.42 * mass ** 0.25;

    // ---------- Objetos ----------
    function addBody(mass, x, y, vx, vy) {
        const body = { mass, radius: radiusOf(mass), x, y, vx, vy, ax: 0, ay: 0, color: COLORS[created % COLORS.length], trail: [] };
        created++;
        bodies.push(body);
        return body;
    }

    function centerOfMass() {
        const center = { mass: 0, x: 0, y: 0, vx: 0, vy: 0 };
        bodies.forEach((body) => {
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
            [[225, 1], [280, 3.8]].forEach(([distance, angle]) => addInOrbit(KINDS.planet, ...around(distance, angle)));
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
        }
    };

    function reset() {
        bodies = [];
        flashes = [];
        created = 0;
        collisions = 0;
        pending = 0;
        camera = { x: 0, y: 0 };
        lab.setValue('attraction', 100);
        lab.setValue('speed', 100);
        SCENES[sceneSelect.value]();
        steady();
        draw();
    }

    // ---------- Física ----------
    function accelerate() {
        const strength = gravity();
        bodies.forEach((body) => {
            body.ax = 0;
            body.ay = 0;
        });
        for (let i = 0; i < bodies.length; i++) {
            const a = bodies[i];
            for (let j = i + 1; j < bodies.length; j++) {
                const b = bodies[j];
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const squared = Math.max(dx * dx + dy * dy, 1);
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
        small.gone = true;
        flashes.push({ x: small.x, y: small.y, size: small.radius, age: 0 });
        collisions++;
    }

    function collide() {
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
    function step() {
        bodies.forEach((body) => {
            body.vx += body.ax * STEP / 2;
            body.vy += body.ay * STEP / 2;
            body.x += body.vx * STEP;
            body.y += body.vy * STEP;
        });
        accelerate();
        bodies.forEach((body) => {
            body.vx += body.ax * STEP / 2;
            body.vy += body.ay * STEP / 2;
        });
        collide();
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

    function drawBody({ x, y, radius, mass, color }) {
        if (mass < STAR_MASS) {
            circle(x, y, radius, color);
            return;
        }
        circle(x, y, radius * 1.7, 'rgba(91, 155, 213, 0.3)');
        circle(x, y, radius, '#8fc1ee');
        circle(x, y, radius * 0.5, '#f1f3f5');
    }

    function draw() {
        ctx.clearRect(0, 0, lab.width, lab.height);
        ctx.save();
        ctx.translate(lab.width / 2, lab.height / 2);
        ctx.scale(scale, scale);
        ctx.translate(-camera.x, -camera.y);

        // O rastro some aos poucos: quatro trechos, do mais apagado ao mais forte
        ctx.lineWidth = 1.5;
        bodies.forEach(({ trail, color }) => {
            ctx.strokeStyle = color;
            const part = Math.ceil(trail.length / 4);
            for (let i = 0; i < 4; i++) {
                const points = trail.slice(i * part, (i + 1) * part + 1);
                if (points.length < 2) continue;
                ctx.globalAlpha = 0.12 * (i + 1);
                ctx.beginPath();
                points.forEach(([x, y]) => ctx.lineTo(x, y));
                ctx.stroke();
            }
        });
        flashes.forEach(({ x, y, size, age }) => {
            ctx.globalAlpha = 0.7 * (1 - age);
            ctx.strokeStyle = '#f1f3f5';
            ctx.beginPath();
            ctx.arc(x, y, size + 22 * age, 0, Math.PI * 2);
            ctx.stroke();
        });
        ctx.globalAlpha = 1;
        bodies.forEach(drawBody);

        if (aim) {
            ctx.strokeStyle = '#f1f3f5';
            ctx.setLineDash([6, 5]);
            ctx.beginPath();
            ctx.moveTo(aim.x, aim.y);
            ctx.lineTo(aim.toX, aim.toY);
            ctx.stroke();
            ctx.setLineDash([]);
            circle(aim.x, aim.y, radiusOf(KINDS[kindSelect.value]), '#f1f3f5');
        }
        ctx.restore();
    }

    function resize() {
        scale = Math.min(lab.width, lab.height) / (VIEW * 2);
        draw();
    }

    function frame(elapsed) {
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
            if (body.trail.length > TRAIL) body.trail.shift();
        });
        flashes.forEach((flash) => { flash.age += elapsed * 2; });
        flashes = flashes.filter((flash) => flash.age < 1);
        draw();
    }

    // ---------- Controles ----------
    function showCount() {
        count.textContent = `${bodies.length === 1 ? '1 objeto' : `${bodies.length} objetos`}. Colisões: ${collisions}.`;
    }

    // Prepara o lugar de mais um: no limite, sai o mais leve
    function makeRoom() {
        if (bodies.length < MAX_BODIES) return;
        const lightest = bodies.reduce((a, b) => (b.mass < a.mass ? b : a));
        bodies = bodies.filter((body) => body !== lightest);
    }

    function finishAdding() {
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
        addInOrbit(KINDS[kindSelect.value], x, y);
        finishAdding();
    }

    // Com o mouse, arrastar lança o objeto. No toque, só tocar: arrastar continua rolando a página
    let launched = false;
    canvas.addEventListener('pointerdown', (event) => {
        launched = false;
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        const start = place(event);
        aim = { ...start, toX: start.x, toY: start.y };
    });
    window.addEventListener('pointermove', (event) => {
        if (!aim) return;
        const { x, y } = place(event);
        aim.toX = x;
        aim.toY = y;
        draw();
    });
    window.addEventListener('pointerup', () => {
        if (!aim) return;
        const { x, y, toX, toY } = aim;
        aim = null;
        if (Math.hypot(toX - x, toY - y) * scale > 8) {
            launched = true; // O clique que vem em seguida não cria outro
            makeRoom();
            addBody(KINDS[kindSelect.value], x, y, (toX - x) * LAUNCH, (toY - y) * LAUNCH);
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
        const { x, y } = place(event);
        createAt(x, y);
    });

    // Para quem usa teclado: nasce em um lugar sorteado
    document.getElementById('add').addEventListener('click', () => {
        const [x, y] = around(70 + Math.random() * 200, Math.random() * Math.PI * 2);
        createAt(camera.x + x, camera.y + y);
    });
    document.getElementById('attraction').addEventListener('input', accelerate);
    sceneSelect.addEventListener('change', reset);
    document.getElementById('reset').addEventListener('click', reset);

    lab.start();
    reset();
})();
