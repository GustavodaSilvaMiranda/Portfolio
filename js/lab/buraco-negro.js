// Laboratório: a luz perto de um buraco negro que não gira.
// O caminho de cada raio segue a equação da relatividade geral (métrica de Schwarzschild).
(function () {
    const count = document.getElementById('count');

    // O buraco fica no ponto 0,0. O menor lado da tela mostra de -VIEW a +VIEW.
    const VIEW = 300;
    const SPEED = 170;      // Velocidade da luz na tela, em unidades por segundo
    const STEP = 1.5;       // Distância de cada passo da conta
    const WAVE_TIME = 1.6;  // Segundos entre uma onda de luz e a próxima
    const FLASH = 48;       // Raios de cada clarão
    const TRAIL = 46;       // Pontos do rastro
    const MAX_RAYS = 500;

    let rays = [];
    let captured = 0;
    let escaped = 0;
    let scale = 1;
    let pending = 0;
    let nextWave = 0;

    const lab = createLab({ onResize: resize, onFrame: frame });
    const { canvas, ctx } = lab;
    const radius = () => lab.value('size'); // Raio do horizonte, de onde nada volta
    const halfWidth = () => lab.width / 2 / scale;
    const halfHeight = () => lab.height / 2 / scale;

    // ---------- Luz ----------
    function addRay(x, y, angle, color) {
        rays.push({ x, y, vx: Math.cos(angle), vy: Math.sin(angle), color, trail: [[x, y]] });
        if (rays.length > MAX_RAYS) rays.shift();
    }

    function wave() {
        const total = lab.value('rays');
        const spread = Math.min(halfHeight() * 0.95, VIEW);
        for (let i = 0; i < total; i++) {
            addRay(-halfWidth(), ((i + 0.5) / total * 2 - 1) * spread, 0, '#8fc1ee');
        }
    }

    function flash(x, y) {
        if (Math.hypot(x, y) <= radius()) {
            captured += FLASH; // Aceso do lado de dentro: nada sai
            return;
        }
        for (let i = 0; i < FLASH; i++) {
            addRay(x, y, i / FLASH * Math.PI * 2, '#f1f3f5');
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
        nextWave -= elapsed;
        if (nextWave <= 0) {
            nextWave += WAVE_TIME;
            wave();
        }
        pending += elapsed * SPEED;
        const steps = Math.floor(pending / STEP);
        pending -= steps * STEP;
        if (!steps) return; // Em telas muito rápidas, nem todo quadro completa um passo

        const horizon = radius();
        const limitX = halfWidth() + 30;
        const limitY = Math.max(halfHeight(), VIEW) + 30;
        rays = rays.filter((ray) => {
            // Quem já caiu ou saiu só espera o rastro sumir
            if (!ray.done) {
                for (let i = 0; i < steps && !ray.done; i++) {
                    if (!move(ray, horizon)) {
                        ray.done = true;
                        captured++;
                    } else if (Math.abs(ray.x) > limitX || Math.abs(ray.y) > limitY) {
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

    // ---------- Desenho ----------
    function draw() {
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

        ctx.beginPath();
        ctx.arc(0, 0, horizon, 0, Math.PI * 2);
        ctx.fillStyle = '#000';
        ctx.fill();
        ctx.restore();

        count.textContent = `Raios engolidos: ${captured}. Escaparam: ${escaped}.`;
    }

    function resize() {
        scale = Math.min(lab.width, lab.height) / (VIEW * 2);
        draw();
    }

    function frame(elapsed) {
        advance(elapsed);
        draw();
    }

    // ---------- Controles ----------
    function reset() {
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

    document.getElementById('size').addEventListener('input', draw);
    document.getElementById('reset').addEventListener('click', reset);
    canvas.addEventListener('click', (event) => {
        const { x, y } = lab.point(event);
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
})();
