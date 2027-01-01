// Laboratório: girassol. A semente número n nasce no centro, girada n vezes o mesmo ângulo,
// e a distância até o centro cresce com a raiz da idade: assim todas ocupam a mesma área.
(function () {
    const TURN = Math.PI * 2;
    const GOLDEN = 180 * (3 - Math.sqrt(5)); // Ângulo de ouro, em graus: 137,508
    const FRONT = 34;  // Pétalas da frente
    const PETALS = 55; // Com as de trás
    const MAX_SEEDS = 900;
    const BLOOM = 5; // Segundos até a flor abrir
    const HOLD = 5;  // Segundos que o sol espera depois de um toque
    const VISIT = 16; // De quantos em quantos segundos a abelha aparece
    // Do verde das sementes novas ao marrom das antigas
    const SEEDS = ['#b9c06a', '#cdb95a', '#d9a94a', '#cf9040', '#b87734', '#9c602b', '#835024'];
    // Flores ao longe: [lugar na largura, tamanho]
    const FIELD = [[0.05, 0.8], [0.14, 1.1], [0.23, 0.7], [0.32, 0.9], [0.69, 0.8], [0.78, 1.15], [0.87, 0.75], [0.95, 1]];

    const note = document.getElementById('note');
    const goldenButton = document.getElementById('golden');
    const spiralsButton = document.getElementById('spirals');
    const bloomButton = document.getElementById('bloom');

    let time = 0;
    let angle = GOLDEN;
    let total = 0;   // Sementes no desenho; vai aos poucos até o número escolhido
    let pace = 4;    // Rapidez com que as sementes chegam ao novo lugar
    let restless = 0; // Quanto falta para a semente mais atrasada chegar
    let spirals = false;
    let spiralsLight = 0;
    let bloom = 0; // De 0 (botão) a 1 (aberta)
    let sun = null;
    let target = null; // Onde o visitante pôs o sol
    let hold = 0;
    let pollen = [];
    let beeLanded = false;
    // Direção atual de cada pétala (as primeiras) e de cada semente
    const turns = new Float64Array(PETALS + MAX_SEEDS + 1);

    const lab = createLab({ onResize: resize, onFrame: frame });
    const { canvas, ctx } = lab;

    // Pétala e folha de tamanho 1, para desenhar em qualquer escala
    const petalShape = new Path2D('M0 0 C.25 -.2 .72 -.24 1 0 C.72 .24 .25 .2 0 0Z');
    const petalVeins = new Path2D('M.1 0 L.88 0 M.12 -.02 Q.5 -.12 .82 -.07 M.12 .02 Q.5 .12 .82 .07');
    const leafShape = new Path2D('M0 0 Q.35 -.42 1 0 Q.45 .32 0 0Z');
    const leafVeins = new Path2D('M0 0 L.92 0 M.25 -.01 L.42 -.16 M.45 -.01 L.63 -.13 M.28 .01 L.44 .12 M.48 .01 L.64 .09');
    const petalColors = [['#a85a08', '#d98a14', '#eda826'], ['#bd6a0c', '#eda51f', '#fbc63e'], ['#cb7a14', '#f8bd35', '#ffdf78']]
        .map((colors) => {
            const paint = ctx.createLinearGradient(0, 0, 1, 0);
            colors.forEach((color, index) => paint.addColorStop(index / 2, color));
            return paint;
        });

    // ---------- Movimento das sementes ----------
    // Cada uma desliza pelo caminho mais curto até o lugar que o ângulo escolhido pede
    function settle(elapsed) {
        const pull = elapsed === Infinity ? 1 : 1 - Math.exp(-elapsed * pace);
        const step = angle * Math.PI / 180;
        const wanted = lab.value('seeds');
        total += (wanted - total) * (elapsed === Infinity ? 1 : 1 - Math.exp(-elapsed * 3));
        if (Math.abs(wanted - total) < 0.5) total = wanted;

        const grown = total * bloom;
        restless = 0;
        for (let k = 0; k < turns.length; k++) {
            const goal = (k - PETALS) * step;
            if (k - PETALS >= grown) {
                turns[k] = goal; // Ainda não nasceu: já nasce no lugar
                continue;
            }
            const gap = goal - turns[k];
            const shortest = gap - TURN * Math.round(gap / TURN);
            turns[k] = Math.abs(shortest) < 0.001 ? goal : turns[k] + shortest * pull;
            restless = Math.max(restless, Math.abs(shortest));
        }
        // As espirais só acendem quando as sementes estão quase no lugar
        const light = spirals && restless < 0.12 ? 1 : 0;
        spiralsLight = elapsed === Infinity ? light : spiralsLight + (light - spiralsLight) * (1 - Math.exp(-elapsed * 5));
    }

    // ---------- Cenário ----------
    // Sem ninguém mexendo, o sol cruza o céu sozinho
    function sunPath() {
        const x = 0.5 - 0.44 * Math.cos(time * 0.2);
        return { x: x * lab.width, y: lab.height * (0.07 + 1.9 * (x - 0.5) ** 2) };
    }

    function moveSun(elapsed) {
        const goal = target || sunPath();
        const pull = 1 - Math.exp(-elapsed * 4);
        sun.x += (goal.x - sun.x) * pull;
        sun.y += (goal.y - sun.y) * pull;
    }

    function drawSky() {
        const low = Math.min(Math.max(sun.y / lab.height, 0), 1); // Perto do chão, a luz fica laranja
        const color = `255, ${Math.round(206 - low * 70)}, ${Math.round(120 - low * 60)}`;
        const glow = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, Math.max(lab.width, lab.height) * 0.7);
        glow.addColorStop(0, `rgba(${color}, 0.55)`);
        glow.addColorStop(0.1, `rgba(${color}, 0.24)`);
        glow.addColorStop(1, `rgba(${color}, 0)`);
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, lab.width, lab.height);
        ctx.beginPath();
        ctx.arc(sun.x, sun.y, 14, 0, TURN);
        ctx.fillStyle = '#ffeebf';
        ctx.fill();
    }

    function drawField() {
        const ground = lab.height * 0.9;
        const unit = lab.height * 0.032;
        FIELD.forEach(([place, size], index) => {
            const x = place * lab.width;
            const y = ground - unit * 2.6 * size + Math.sin(time + index) * 0.8;
            const lean = Math.max(Math.min((sun.x - x) / lab.width, 1), -1) * unit * 0.6;
            ctx.strokeStyle = '#324a2a';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x, lab.height);
            ctx.quadraticCurveTo(x, y + unit, x + lean, y);
            ctx.stroke();
            ctx.save();
            ctx.translate(x + lean, y);
            ctx.scale(unit * size, unit * size);
            ctx.fillStyle = '#8a6420';
            for (let i = 0; i < 12; i++) {
                ctx.rotate(TURN / 12);
                ctx.fill(petalShape);
            }
            ctx.beginPath();
            ctx.arc(0, 0, 0.45, 0, TURN);
            ctx.fillStyle = '#2b1c10';
            ctx.fill();
            ctx.restore();
        });
        ctx.beginPath();
        ctx.moveTo(0, lab.height);
        ctx.lineTo(0, ground + 8);
        ctx.quadraticCurveTo(lab.width / 2, ground - 14, lab.width, ground + 8);
        ctx.lineTo(lab.width, lab.height);
        ctx.fillStyle = '#1c2919';
        ctx.fill();
    }

    // ---------- Flor ----------
    function drawStem(x, y, radius) {
        const sway = Math.sin(time * 0.8) * 5;
        const root = lab.width / 2;
        const bottom = lab.height * 0.95;
        const middle = (y + bottom) / 2;
        const thick = Math.max(radius * 0.14, 5);
        ctx.lineCap = 'round';
        [['#3f6630', thick], ['#5f8f49', thick * 0.35]].forEach(([color, width]) => {
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.quadraticCurveTo(x + sway, middle, root, bottom);
            ctx.stroke();
        });

        const start = y + radius * 1.5; // Abaixo das pétalas
        [[1, 0.35], [-1, 0.62]].forEach(([side, place]) => {
            const size = radius * 1.05 * Math.min(0.35 + bloom, 1);
            ctx.save();
            ctx.translate((x + root + sway) / 2, start + (bottom - start) * place);
            ctx.scale(side * size, size);
            ctx.rotate(-0.35 + Math.sin(time * 0.9 + side) * 0.05);
            ctx.fillStyle = side > 0 ? '#5d8f45' : '#4f7f3c';
            ctx.fill(leafShape);
            ctx.strokeStyle = 'rgba(200, 225, 170, 0.35)';
            ctx.lineWidth = 1.2 / size;
            ctx.stroke(leafVeins);
            ctx.restore();
        });
    }

    function drawPetals(radius, full, toSun) {
        const open = Math.max((bloom - 0.25) / 0.75, 0) ** 0.7;
        const length = full * 0.95 * open;

        // Sépalas verdes, atrás de tudo: são o que se vê no botão fechado
        ctx.fillStyle = '#4f7f3c';
        for (let i = 0; i < 21; i++) {
            const size = full * 0.42 * Math.min(0.3 + bloom, 1);
            ctx.save();
            ctx.rotate(i / 21 * TURN);
            ctx.translate(radius * 0.92, 0);
            ctx.scale(size, size);
            ctx.fill(petalShape);
            ctx.restore();
        }
        if (length < 1) return;

        // As pétalas seguem o mesmo giro das sementes
        for (let i = PETALS; i > 0; i--) {
            const back = i > FRONT;
            const direction = turns[PETALS - i];
            const own = length * (back ? 1.08 : 0.94 + 0.08 * Math.sin(i * 2.4)) * (1 + 0.02 * Math.sin(time * 1.6 + i));
            const light = Math.cos(direction - toSun);
            ctx.save();
            ctx.rotate(direction);
            ctx.translate(radius * 0.84, 0);
            ctx.scale(own, own * 1.1);
            ctx.fillStyle = petalColors[back ? 0 : light > 0.25 ? 2 : 1];
            ctx.fill(petalShape);
            ctx.strokeStyle = 'rgba(120, 60, 5, 0.3)';
            ctx.lineWidth = 1 / own;
            ctx.stroke(petalShape);
            if (!back) ctx.stroke(petalVeins);
            ctx.restore();
        }
    }

    function draw() {
        if (!sun) return;
        ctx.clearRect(0, 0, lab.width, lab.height);
        drawSky();
        drawField();

        const grown = total * bloom;
        const full = Math.min(lab.width * 0.23, lab.height * 0.2); // Raio do miolo com a flor aberta
        const spacing = full / Math.sqrt(total);
        const radius = spacing * Math.sqrt(grown);

        // A flor se inclina para o sol
        const homeX = lab.width / 2;
        const homeY = lab.height * 0.46;
        const toSun = Math.atan2(sun.y - homeY, sun.x - homeX);
        const tilt = Math.min(Math.hypot(sun.x - homeX, sun.y - homeY) / (lab.height * 0.9), 1) * 0.8;
        const x = homeX + Math.cos(toSun) * tilt * full * 0.18;
        const y = homeY + Math.sin(toSun) * tilt * full * 0.18;
        drawStem(x, y, full);

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(toSun);
        ctx.scale(Math.cos(tilt), 1);
        ctx.rotate(-toSun);
        drawPetals(radius, full, toSun);

        const shade = ctx.createRadialGradient(0, 0, radius * 0.3, 0, 0, radius + spacing);
        shade.addColorStop(0, '#3a2714');
        shade.addColorStop(1, '#1f1209');
        ctx.beginPath();
        ctx.arc(0, 0, radius + spacing, 0, TURN);
        ctx.fillStyle = shade;
        ctx.fill();

        // O miolo é abaulado: o centro avança na direção do sol
        const bulge = Math.sin(tilt) * full * 0.28;
        const place = (index) => {
            const age = grown - index;
            const own = spacing * Math.sqrt(age);
            const lift = bulge * (1 - age / total);
            const direction = turns[index + PETALS];
            return [Math.cos(direction) * own + Math.cos(toSun) * lift, Math.sin(direction) * own + Math.sin(toSun) * lift];
        };
        const groups = SEEDS.map(() => []);
        for (let i = 0; i < grown; i++) {
            groups[Math.min(Math.floor((grown - i) / total * SEEDS.length), SEEDS.length - 1)].push(place(i));
        }
        const dots = (points, size, shift, color) => {
            ctx.beginPath();
            points.forEach(([dotX, dotY]) => {
                ctx.moveTo(dotX + Math.cos(toSun) * shift + size, dotY + Math.sin(toSun) * shift);
                ctx.arc(dotX + Math.cos(toSun) * shift, dotY + Math.sin(toSun) * shift, size, 0, TURN);
            });
            ctx.fillStyle = color;
            ctx.fill();
        };
        const size = spacing * 0.64;
        ctx.globalAlpha = 1 - spiralsLight * 0.55;
        groups.forEach((group, index) => {
            dots(group, size, 0, SEEDS[index]);
            dots(group, size * 0.4, size * 0.35, 'rgba(255, 240, 200, 0.45)'); // Brilho do lado do sol
        });
        ctx.globalAlpha = 1;

        if (spiralsLight > 0.02) {
            const [some, more] = spiralPair();
            ctx.globalAlpha = spiralsLight;
            drawSpirals(some, '#ffe08a', grown, place);
            drawSpirals(more, '#8fc1ee', grown, place);
            ctx.globalAlpha = 1;
        }
        ctx.restore();
        drawBee(x, y, full);
        drawPollen();
    }

    // Quais espirais o olho vê depende do número de sementes, mas são sempre números de Fibonacci
    function spiralPair() {
        return lab.value('seeds') < 380 ? [21, 34] : [34, 55];
    }

    // Liga cada semente à que nasceu "jump" depois: com o ângulo de ouro, são vizinhas
    function drawSpirals(jump, color, grown, place) {
        ctx.beginPath();
        for (let i = 0; i + jump < grown - total * 0.12; i++) { // Perto do centro, as vizinhas são outras
            ctx.moveTo(...place(i));
            ctx.lineTo(...place(i + jump));
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        ctx.stroke();
    }

    // ---------- Abelha ----------
    // Chega por um lado, pousa no miolo, solta pólen e vai embora pelo outro
    function drawBee(x, y, full) {
        const clock = time + VISIT / 2; // A primeira visita não demora tanto
        const moment = clock % VISIT;
        if (clock < VISIT || bloom < 1 || moment > 11) {
            beeLanded = false;
            return;
        }
        const ease = (value) => value ** 2 * (3 - 2 * value);
        const arrive = ease(Math.min(moment / 4, 1));
        const leave = ease(Math.max((moment - 7) / 4, 0));
        const flying = 1 - arrive + leave;
        const side = Math.floor(clock / VISIT) % 2 ? 1 : -1;
        const spot = full * 0.35;
        const beeX = x + spot * side + side * (1 - arrive) * (lab.width / 2 + 40) - side * leave * (lab.width / 2 + 60);
        const beeY = y - spot * 0.4 - flying * full * 0.9 + Math.sin(time * 5) * 9 * Math.min(flying * 4, 1);
        const size = Math.max(full * 0.085, 6);

        if (arrive === 1 && !beeLanded) {
            beeLanded = true;
            burst(beeX, beeY, full * 0.2, 14);
        }
        ctx.save();
        ctx.translate(beeX, beeY);
        ctx.scale(-side * size, size); // Olha para onde voa
        ctx.fillStyle = 'rgba(225, 238, 250, 0.7)';
        const flap = flying ? Math.sin(time * 60) * 0.5 : -0.3;
        [-0.5, 0.1].forEach((lean) => {
            ctx.beginPath();
            ctx.ellipse(-0.1 + lean * 0.4, -0.9, 0.32, 0.75, lean + flap * 0.5, 0, TURN);
            ctx.fill();
        });
        ctx.beginPath();
        ctx.ellipse(0, 0, 1.15, 0.72, 0, 0, TURN);
        ctx.fillStyle = '#ffc93c';
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.fillStyle = '#2b1c10';
        [-0.75, -0.2, 0.35].forEach((stripe) => ctx.fillRect(stripe, -1, 0.27, 2));
        ctx.restore();
        ctx.beginPath();
        ctx.arc(1.15, -0.05, 0.45, 0, TURN);
        ctx.fillStyle = '#2b1c10';
        ctx.fill();
        ctx.restore();
    }

    // ---------- Pólen ----------
    function burst(x, y, reach, count) {
        for (let i = 0; i < count && pollen.length < 150; i++) {
            const direction = Math.random() * TURN;
            const own = Math.sqrt(Math.random()) * reach;
            pollen.push({
                x: x + Math.cos(direction) * own, y: y + Math.sin(direction) * own,
                vx: Math.cos(direction) * 45, vy: Math.sin(direction) * 45 - 20,
                life: 1, size: 1 + Math.random() * 1.6
            });
        }
    }

    function movePollen(elapsed) {
        pollen.forEach((grain) => {
            grain.vx += Math.sin(time * 2 + grain.size * 9) * 30 * elapsed;
            grain.vy -= 8 * elapsed;
            grain.x += grain.vx * elapsed;
            grain.y += grain.vy * elapsed;
            grain.life -= elapsed / 3;
        });
        pollen = pollen.filter((grain) => grain.life > 0);
    }

    function drawPollen() {
        ctx.fillStyle = '#ffe08a';
        pollen.forEach(({ x, y, life, size }) => {
            ctx.globalAlpha = life;
            ctx.beginPath();
            ctx.arc(x, y, size, 0, TURN);
            ctx.fill();
        });
        ctx.globalAlpha = 1;
    }

    // ---------- Laço ----------
    function frame(elapsed) {
        time += elapsed;
        bloom = Math.min(Math.max(bloom + elapsed / BLOOM, 0), 1); // O primeiro quadro pode vir com tempo negativo
        if (hold > 0) {
            hold -= elapsed;
            if (hold <= 0) target = null;
        }
        settle(elapsed);
        moveSun(elapsed);
        movePollen(elapsed);
        draw();
    }

    function resize() {
        target = null;
        sun = sunPath();
        draw();
    }

    // ---------- Controles ----------
    // Com o experimento em pausa, a mudança aparece de uma vez
    function refresh() {
        if (!lab.paused) return;
        settle(Infinity);
        draw();
    }

    // O campo já mostra o valor escolhido; as sementes chegam aos poucos
    function showAngle() {
        lab.setValue('angle', angle.toFixed(1));
        document.getElementById('angle-value').textContent = `${angle.toFixed(1).replace('.', ',')}°`;
        goldenButton.setAttribute('aria-pressed', String(angle === GOLDEN));
    }

    function setSpirals(on) {
        spirals = on;
        spiralsButton.setAttribute('aria-pressed', String(on));
        const [some, more] = spiralPair();
        note.textContent = on
            ? `${some} espirais douradas para um lado e ${more} azuis para o outro: são dois números seguidos da sequência de Fibonacci, em que cada número é a soma dos dois anteriores.`
            : '';
    }

    function setAngle(value, speed) {
        angle = Math.abs(value - GOLDEN) < 0.05 ? GOLDEN : value;
        pace = speed;
        if (angle !== GOLDEN) setSpirals(false); // Estas espirais só existem com o ângulo de ouro
        showAngle();
        refresh();
    }

    document.getElementById('angle').addEventListener('input', () => setAngle(lab.value('angle'), 4));
    document.getElementById('seeds').addEventListener('input', () => {
        showAngle();
        setSpirals(spirals);
        refresh();
    });

    // No celular, os botões ficam longe da flor: ela volta para a tela
    const tries = [...document.querySelectorAll('[data-angle]')];
    [goldenButton, spiralsButton, bloomButton, ...tries].forEach((button) =>
        button.addEventListener('click', () => canvas.scrollIntoView({ block: 'nearest' })));
    goldenButton.addEventListener('click', () => setAngle(GOLDEN, 2)); // Mais devagar, para ver o padrão se formar
    tries.forEach((button) => button.addEventListener('click', () => setAngle(Number(button.dataset.angle), 2)));
    spiralsButton.addEventListener('click', () => {
        setSpirals(!spirals);
        if (spirals) setAngle(GOLDEN, 3);
        refresh();
    });
    bloomButton.addEventListener('click', () => {
        bloom = lab.paused ? 1 : 0;
        refresh();
    });

    function followPointer(event) {
        target = lab.point(event);
        hold = event.pointerType === 'mouse' ? 0 : HOLD;
        if (!lab.paused) return;
        sun = { ...target };
        draw();
    }
    canvas.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'mouse') followPointer(event); // No toque, arrastar rola a página
    });
    canvas.addEventListener('pointerleave', (event) => {
        if (event.pointerType === 'mouse') target = null;
    });
    canvas.addEventListener('click', (event) => {
        followPointer(event);
        if (!lab.paused) burst(lab.width / 2, lab.height * 0.46, lab.height * 0.2, 26);
    });

    if (lab.paused) bloom = 1; // Com menos movimento, a flor já começa aberta
    total = lab.value('seeds');
    settle(Infinity);
    lab.start();
    showAngle();
})();
