// Laboratório: a luz perto de um buraco negro que não gira.
// O caminho de cada raio segue a equação da relatividade geral (métrica de Schwarzschild).
(function () {
    const count = document.getElementById('count');
    const modeSelect = document.getElementById('mode');
    const aimResult = document.getElementById('aim-result');

    // O buraco fica no ponto 0,0. O menor lado da tela mostra de -VIEW a +VIEW.
    const VIEW = 300;
    const SPEED = 170;      // Velocidade da luz na tela, em unidades por segundo
    const STEP = 1.5;       // Distância de cada passo da conta
    const WAVE_TIME = 1.6;  // Segundos entre uma onda de luz e a próxima
    const FLASH = 48;       // Raios de cada clarão
    const TRAIL = 46;       // Pontos do rastro
    const MAX_RAYS = 500;
    const BLUE = '#8fc1ee'; // Escapa
    const GOLD = '#ffd97a'; // Escapa depois de uma curva fechada
    const RED = '#ff8f80';  // Cai

    let rays = [];
    let captured = 0;
    let escaped = 0;
    let scale = 1;
    let pending = 0;
    let nextWave = 0;
    let aimed = null; // O raio da mira, com o caminho inteiro

    const lab = createLab({ onResize: resize, onFrame: frame });
    const { canvas, ctx } = lab;
    const telescope = createTelescope(lab); // Em js/lab/telescopio.js
    const watching = () => modeSelect.value === 'telescope';
    const radius = () => lab.value('size'); // Raio do horizonte, de onde nada volta
    const halfWidth = () => lab.width / 2 / scale;
    const halfHeight = () => lab.height / 2 / scale;

    // ---------- Luz ----------
    // A conta é rápida: dá para saber o destino do raio antes de desenhar
    function fate(ray) {
        const probe = { x: ray.x, y: ray.y, vx: ray.vx, vy: ray.vy };
        const start = Math.atan2(ray.vy, ray.vx);
        let direction = start;
        let turned = 0;
        for (let i = 0; i < 3000 && outside(probe) < 1; i++) {
            if (!move(probe, radius())) return RED;
            const now = Math.atan2(probe.vy, probe.vx);
            turned += Math.atan2(Math.sin(now - direction), Math.cos(now - direction));
            direction = now;
        }
        return Math.abs(turned) > Math.PI / 2 ? GOLD : BLUE;
    }

    // Passa de 1 quando sai da área calculada
    function outside(ray) {
        return Math.max(Math.abs(ray.x) / (halfWidth() + 30), Math.abs(ray.y) / (Math.max(halfHeight(), VIEW) + 30));
    }

    function addRay(x, y, angle) {
        const ray = { x, y, vx: Math.cos(angle), vy: Math.sin(angle), trail: [[x, y]] };
        ray.color = fate(ray);
        rays.push(ray);
        if (rays.length > MAX_RAYS) rays.shift();
    }

    function wave() {
        const total = lab.value('rays');
        const spread = Math.min(halfHeight() * 0.95, VIEW);
        for (let i = 0; i < total; i++) {
            addRay(-halfWidth(), ((i + 0.5) / total * 2 - 1) * spread, 0);
        }
    }

    function flash(x, y) {
        if (Math.hypot(x, y) <= radius()) {
            captured += FLASH; // Aceso do lado de dentro: nada sai
            return;
        }
        for (let i = 0; i < FLASH; i++) {
            addRay(x, y, i / FLASH * Math.PI * 2);
            // Já nasce com um pedaço do rastro, para aparecer mesmo com a animação pausada
            const ray = rays[rays.length - 1];
            for (let k = 0; k < 8 && !ray.done; k++) {
                if (move(ray, radius())) continue;
                ray.done = true;
                captured++;
            }
            ray.trail.push([ray.x, ray.y]);
        }
    }

    // Anda STEP unidades. Devolve false quando o raio cruza o horizonte
    function move(ray, horizon) {
        const turn = ray.x * ray.vy - ray.y * ray.vx; // Não muda ao longo do caminho
        const pull = (x, y) => -1.5 * horizon * turn * turn / Math.hypot(x, y) ** 5;
        // Perto do buraco a conta anda mais rápido; dividir mantém o passo igual na tela
        const time = STEP / Math.hypot(ray.vx, ray.vy);

        let force = pull(ray.x, ray.y);
        const halfX = ray.vx + ray.x * force * time / 2;
        const halfY = ray.vy + ray.y * force * time / 2;
        ray.x += halfX * time;
        ray.y += halfY * time;
        if (Math.hypot(ray.x, ray.y) <= horizon) return false;
        force = pull(ray.x, ray.y);
        ray.vx = halfX + ray.x * force * time / 2;
        ray.vy = halfY + ray.y * force * time / 2;
        return true;
    }

    function advance(elapsed) {
        const aiming = aimed && !aimed.done;
        if (!aiming) nextWave -= elapsed; // Enquanto o raio da mira anda, as ondas esperam
        if (nextWave <= 0) {
            nextWave += WAVE_TIME;
            wave();
        }
        pending += elapsed * SPEED;
        const steps = Math.floor(pending / STEP);
        pending -= steps * STEP;
        if (!steps) return; // Em telas muito rápidas, nem todo quadro completa um passo

        const horizon = radius();
        if (aiming) follow(steps);
        rays = rays.filter((ray) => {
            // Quem já caiu ou saiu só espera o rastro sumir
            if (!ray.done) {
                for (let i = 0; i < steps && !ray.done; i++) {
                    if (!move(ray, horizon)) {
                        ray.done = true;
                        captured++;
                    } else if (outside(ray) >= 1) {
                        ray.done = true;
                        escaped++;
                    }
                }
                ray.trail.push([ray.x, ray.y]);
                if (ray.trail.length > TRAIL) ray.trail.shift();
            } else {
                ray.trail.shift();
            }
            return ray.trail.length > 1;
        });
    }

    // ---------- Mira ----------
    const aimHeight = () => -lab.value('aim') * radius();

    function shoot() {
        const start = [-halfWidth(), aimHeight()];
        aimed = { x: start[0], y: start[1], vx: 1, vy: 0, path: [start], turned: 0, done: false };
        rays = [];
        aimResult.textContent = '';
        if (lab.paused) follow(20000); // Em pausa, mostra o caminho completo
        draw();
    }

    function follow(steps) {
        for (let i = 0; i < steps && !aimed.done; i++) {
            const before = Math.atan2(aimed.vy, aimed.vx);
            const alive = move(aimed, radius());
            aimed.path.push([aimed.x, aimed.y]);
            if (!alive) {
                aimed.done = true;
                aimed.color = RED;
                aimResult.textContent = 'O raio caiu. Tente um pouco mais alto.';
                return;
            }
            const now = Math.atan2(aimed.vy, aimed.vx);
            aimed.turned += Math.atan2(Math.sin(now - before), Math.cos(now - before));
            if (outside(aimed) < 1) continue;
            aimed.done = true;
            nextWave = 2.5; // Deixa ver o resultado antes da próxima onda
            const degrees = Math.round(Math.abs(aimed.turned) * 180 / Math.PI);
            aimed.color = degrees > 90 ? GOLD : BLUE;
            aimResult.textContent = degrees >= 360 ? `Conseguiu! A luz deu a volta e escapou depois de virar ${degrees}°.`
                : `A luz escapou depois de virar ${degrees}°. Quanto mais perto do limite, mais ela vira.`;
        }
    }

    function drawAim() {
        ctx.setLineDash([3, 5]);
        ctx.strokeStyle = 'rgba(255, 217, 122, 0.6)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-halfWidth(), aimHeight());
        ctx.lineTo(-radius() * 1.5, aimHeight());
        ctx.stroke();
        ctx.setLineDash([]);
        if (!aimed) return;
        ctx.strokeStyle = aimed.color || '#f1f3f5';
        ctx.lineWidth = 3;
        ctx.beginPath();
        aimed.path.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.stroke();
    }

    // ---------- Desenho ----------
    function draw() {
        if (watching()) {
            telescope.draw();
            return;
        }
        const horizon = radius();
        ctx.clearRect(0, 0, lab.width, lab.height);
        ctx.save();
        ctx.translate(lab.width / 2, lab.height / 2);
        ctx.scale(scale, scale);

        const glow = ctx.createRadialGradient(0, 0, horizon, 0, 0, horizon * 3.2);
        glow.addColorStop(0, 'rgba(91, 155, 213, 0.45)');
        glow.addColorStop(1, 'rgba(91, 155, 213, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, horizon * 3.2, 0, Math.PI * 2);
        ctx.fill();

        // Esfera de fótons: a 1,5 raio, a luz consegue dar voltas
        ctx.beginPath();
        ctx.arc(0, 0, horizon * 1.5, 0, Math.PI * 2);
        ctx.setLineDash([5, 6]);
        ctx.strokeStyle = '#b5d8f7';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.setLineDash([]);

        // O rastro some aos poucos: três trechos, do mais apagado ao mais forte
        ctx.lineWidth = 1.6;
        ctx.lineJoin = 'round';
        rays.forEach(({ trail, color }) => {
            ctx.strokeStyle = color;
            const part = Math.ceil(trail.length / 3);
            for (let i = 0; i < 3; i++) {
                const points = trail.slice(i * part, (i + 1) * part + 1);
                if (points.length < 2) continue;
                ctx.globalAlpha = 0.28 * (i + 1);
                ctx.beginPath();
                points.forEach(([x, y]) => ctx.lineTo(x, y));
                ctx.stroke();
            }
        });
        ctx.globalAlpha = 1;
        drawAim();

        ctx.beginPath();
        ctx.arc(0, 0, horizon, 0, Math.PI * 2);
        ctx.fillStyle = '#000';
        ctx.fill();
        ctx.restore();

        count.textContent = `Raios engolidos: ${captured}. Escaparam: ${escaped}.`;
    }

    function resize() {
        scale = Math.min(lab.width, lab.height) / (VIEW * 2);
        telescope.resize();
        draw();
    }

    function frame(elapsed) {
        if (watching()) telescope.advance(Math.max(elapsed, 0));
        else advance(Math.max(elapsed, 0));
        draw();
    }

    // ---------- Controles ----------
    function showAim() {
        document.getElementById('aim-value').textContent = lab.value('aim').toFixed(3).replace('.', ',');
    }

    // Cada modo mostra só os controles que usa
    function setMode(mode) {
        modeSelect.value = mode;
        document.querySelectorAll('.lab-controls [data-mode]').forEach((element) => {
            element.hidden = element.dataset.mode !== mode;
        });
        aimResult.textContent = '';
        aimed = null;
        draw();
    }

    function reset() {
        telescope.reset();
        aimed = null;
        aimResult.textContent = '';
        lab.setValue('tilt', 80);
        lab.setValue('aim', 3);
        showAim();
        rays = [];
        captured = 0;
        escaped = 0;
        pending = 0;
        nextWave = 0;
        lab.setValue('size', 45);
        lab.setValue('rays', 24);
        for (let i = 0; i < 200; i++) advance(1 / 60); // Já aparece com luz, mesmo pausado
        draw();
    }

    document.getElementById('size').addEventListener('input', () => {
        aimed = null; // O caminho era do tamanho antigo
        aimResult.textContent = '';
        rays.forEach((ray) => { if (!ray.done) ray.color = fate(ray); });
        showAim();
        draw();
    });
    ['tilt', 'rays'].forEach((id) => document.getElementById(id).addEventListener('input', () => {
        showAim();
        draw();
    }));
    document.getElementById('aim').addEventListener('input', () => {
        showAim();
        draw();
    });
    document.getElementById('shoot').addEventListener('click', () => {
        canvas.scrollIntoView({ block: 'nearest' }); // No celular, o quadro está longe
        shoot();
    });
    const namesButton = document.getElementById('names');
    namesButton.addEventListener('click', () => {
        const on = namesButton.getAttribute('aria-pressed') !== 'true';
        namesButton.setAttribute('aria-pressed', String(on));
        telescope.showNames(on);
        draw();
    });
    modeSelect.addEventListener('change', () => setMode(modeSelect.value));
    document.querySelectorAll('[data-try]').forEach((button) => button.addEventListener('click', () => {
        const aim = button.dataset.try === 'aim';
        canvas.scrollIntoView({ block: 'nearest' });
        if (!aim) lab.setValue('tilt', button.dataset.try === 'side' ? 85 : 10);
        else lab.setValue('aim', 2.62);
        showAim();
        setMode(aim ? 'rays' : 'telescope');
        if (aim) shoot();
    }));

    // No telescópio, o mouse arrasta o buraco negro. No toque, ele vai até onde se tocou
    let dragging = false;
    canvas.addEventListener('pointerdown', (event) => {
        dragging = watching() && event.pointerType === 'mouse' && event.button === 0;
        if (dragging) event.preventDefault();
    });
    window.addEventListener('pointermove', (event) => {
        if (!dragging) return;
        telescope.moveTo(lab.point(event), true);
        if (lab.paused) draw();
    });
    window.addEventListener('pointerup', () => { dragging = false; });
    document.getElementById('reset').addEventListener('click', reset);
    canvas.addEventListener('click', (event) => {
        const { x, y } = lab.point(event);
        if (watching()) {
            telescope.moveTo({ x, y }, lab.paused);
            draw();
            return;
        }
        flash((x - lab.width / 2) / scale, (y - lab.height / 2) / scale);
        draw();
    });

    // Para quem usa teclado: o clarão nasce em um lugar sorteado, fora do buraco
    document.getElementById('flash').addEventListener('click', () => {
        const angle = Math.random() * Math.PI * 2;
        const distance = radius() * 1.6 + Math.random() * 120;
        flash(Math.cos(angle) * distance, Math.sin(angle) * distance);
        draw();
    });

    lab.start();
    reset();
    setMode('telescope');
})();
