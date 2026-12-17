// Laboratório: sistema solar. O tempo de cada órbita é real; tamanhos e distâncias, não.
// O desenho de perto de cada astro fica em solar-superficies.js.
(function () {
    // "days" é a duração do ano, "distance" é a distância média do Sol em milhões de km e
    // "diameter" é o diâmetro em km (NASA). "size" é só o tamanho do desenho, e "reach" é
    // quanto espaço o astro ocupa de perto, com anéis e luas, em raios. "focus" é o ponto que
    // a câmera olha no zoom máximo: a beirada, ou o que houver de mais interessante
    const BODIES = [
        { id: 'sun', name: 'Sol', diameter: 1392700, size: 15, color: '#ffd27a', reach: 1.6, focus: [0, -0.9],
            about: 'É uma estrela: uma bola de gás quente que concentra 99,8% da massa do sistema solar. A superfície tem cerca de 5.500 °C. As manchas escuras são regiões mais frias, e os arcos na borda são erupções.' },
        { id: 'mercury', name: 'Mercúrio', days: 88, distance: 57.9, diameter: 4879, size: 4, color: '#a9a29a', reach: 1.25, focus: [0, -0.75],
            about: 'Cheio de crateras, porque quase não tem ar para queimar o que cai do espaço. De dia chega a 430 °C e, à noite, cai para 180 °C negativos.' },
        { id: 'venus', name: 'Vênus', days: 224.7, distance: 108.2, diameter: 12104, size: 7, color: '#e3c690', reach: 1.45, focus: [0, -0.95],
            about: 'É o planeta mais quente, com cerca de 465 °C no chão. Tem muitos vulcões, e nuvens grossas de ácido sulfúrico cobrem tudo. Aqui elas estão mais finas, para dar para ver a superfície.' },
        { id: 'earth', name: 'Terra', days: 365.2, distance: 149.6, diameter: 12756, size: 7.5, color: '#5b9bd5', reach: 1.45, focus: [0, -0.95],
            about: 'O único lugar onde sabemos que existe vida. A água cobre cerca de 71% da superfície. Procure os pinguins no gelo e a baleia no mar.' },
        { id: 'mars', name: 'Marte', days: 687, distance: 228, diameter: 6792, size: 5.5, color: '#d0714f', reach: 1.35, focus: [0, -0.95],
            about: 'Um deserto frio, avermelhado pela ferrugem do solo. Tem o Monte Olimpo, um vulcão com mais de 20 km de altura, gelo nos polos e jipes-robô enviados da Terra.' },
        { id: 'jupiter', name: 'Júpiter', days: 4331, distance: 778.5, diameter: 142984, size: 15, color: '#d8b08c', reach: 1.75, focus: [0, 0.33],
            about: 'Não tem chão firme: as faixas são nuvens. A Grande Mancha Vermelha é uma tempestade maior que a Terra. Em volta estão as quatro maiores das muitas luas.' },
        { id: 'saturn', name: 'Saturno', days: 10747, distance: 1432, diameter: 120536, size: 12, color: '#e6d3a3', ring: true, reach: 2.2, focus: [1.25, 0.1],
            about: 'Também é feito de gás. Os anéis são pedaços de gelo e rocha, e os de dentro giram mais rápido. No polo norte há uma tempestade em forma de hexágono.' },
        { id: 'uranus', name: 'Urano', days: 30589, distance: 2867, diameter: 51118, size: 9.5, color: '#a8dfe4', reach: 1.75, focus: [0, -0.6],
            about: 'Um gigante gelado que gira praticamente deitado, por isso os anéis aparecem em pé. O metano da atmosfera dá a cor azul-esverdeada.' },
        { id: 'neptune', name: 'Netuno', days: 59800, distance: 4515, diameter: 49528, size: 9.5, color: '#5f7fe0', reach: 1.35, focus: [0, 0.2],
            about: 'Tem os ventos mais rápidos do sistema solar, com mais de 2.000 km/h. Eles esticam as nuvens brancas e empurram tempestades escuras.' }
    ];
    const SUN = 0;
    const EARTH = 3;
    const YEAR = 365.25;
    const LIGHT = 17.99;   // Milhões de km que a luz percorre por minuto
    const TILT = 0.5;      // Achatamento das órbitas, como se vistas de lado
    const MARGIN = 22;
    const ZOOM_TIME = 1.4; // Segundos para a câmera passar de um nível a outro
    const CLOSER = 3.2;    // Quanto o segundo nível aumenta em relação ao primeiro

    const select = document.getElementById('planet');
    const facts = document.getElementById('facts');
    const about = document.getElementById('about');
    const clock = document.getElementById('clock');
    const approach = document.getElementById('approach');
    const zoomRange = document.getElementById('zoom');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stars = Array.from({ length: 90 }, () => [Math.random(), Math.random(), 0.4 + Math.random() * 0.9]);

    let days = 0;
    let time = 0;  // Segundos de animação das superfícies
    let first = 0; // Raio da primeira órbita e espaço entre elas
    let gap = 0;
    let scale = 1;
    let selected = EARTH;
    let zoom = 0;  // 0 mostra o sistema inteiro; 1, o astro de perto; 2, a superfície
    let flight = null;
    let flightTarget = 0;

    const lab = createLab({ onResize: resize, onFrame: frame });
    const { canvas, ctx } = lab;

    const number = (value, digits = 0) => value.toLocaleString('pt-BR', { maximumFractionDigits: digits });

    function duration(value) {
        if (value < YEAR * 2) return `${number(value)} dias`;
        return `${number(value / YEAR, 1)} anos`;
    }

    function lightTime(minutes) {
        if (minutes < 60) return `${number(minutes)} minutos`;
        return `${Math.floor(minutes / 60)} h ${Math.round(minutes % 60)} min`;
    }

    function resize() {
        const outer = Math.min(lab.width / 2 - MARGIN, (lab.height / 2 - MARGIN) / TILT);
        scale = Math.min(Math.max(outer / 420, 0.55), 1.2);
        first = outer * 0.17;
        gap = (outer - first) / (BODIES.length - 2);
        draw();
    }

    // ---------- Câmera ----------
    const orbit = (index) => first + gap * (index - 1);

    // Posição no sistema, com o Sol no 0,0
    function position(index) {
        if (index === SUN) return { x: 0, y: 0 };
        // Começam espalhados, em posições inventadas, e giram no sentido anti-horário
        const angle = (index - 1) * 2.4 + days / BODIES[index].days * Math.PI * 2;
        return { x: Math.cos(angle) * orbit(index), y: -Math.sin(angle) * orbit(index) * TILT };
    }

    const smooth = (value) => value * value * (3 - 2 * value);

    // Quanto tudo cresce, e onde fica o Sol na tela, para o escolhido ir até o centro
    function view() {
        const { size, reach, focus } = BODIES[selected];
        const eased = smooth(Math.min(zoom, 1));
        const dive = smooth(Math.max(zoom - 1, 0));
        const close = Math.min(lab.width, lab.height) * 0.48 / reach;
        const factor = (close / (size * scale)) ** eased * CLOSER ** dive;
        const target = position(selected);
        const radius = size * scale * factor;
        return {
            factor,
            x: lab.width / 2 + target.x * (1 - eased) - target.x * factor - focus[0] * radius * dive,
            y: lab.height / 2 + target.y * (1 - eased) - target.y * factor - focus[1] * radius * dive
        };
    }

    function place(index, camera) {
        const { x, y } = position(index);
        return {
            x: camera.x + x * camera.factor,
            y: camera.y + y * camera.factor,
            radius: BODIES[index].size * scale * camera.factor
        };
    }

    // ---------- Desenho ----------
    function circle(x, y, radius, color) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
    }

    function drawBody(index, camera) {
        const body = BODIES[index];
        const { x, y, radius } = place(index, camera);
        const reach = radius * 2.3;
        if (x < -reach || y < -reach || x > lab.width + reach || y > lab.height + reach) return;

        // De longe, uma bolinha; de perto, a superfície aparece aos poucos
        const detail = index === selected ? Math.min(Math.max((radius - 24) / 40, 0), 1) : 0;
        if (detail < 1) {
            ctx.globalAlpha = 1 - detail;
            if (index === SUN) circle(x, y, radius * 1.6, 'rgba(255, 205, 110, 0.25)');
            circle(x, y, radius, body.color);
            if (body.ring) {
                ctx.beginPath();
                ctx.ellipse(x, y, radius * 1.9, radius * 0.6, -0.3, 0, Math.PI * 2);
                ctx.strokeStyle = body.color;
                ctx.lineWidth = 2;
                ctx.stroke();
            }
        }
        if (detail > 0) {
            ctx.globalAlpha = detail;
            const { x: fromX, y: fromY } = position(index);
            drawSurface(index, x, y, radius, Math.atan2(-fromY, -fromX), detail);
        }
        ctx.globalAlpha = 1;
        if (index === selected && zoom < 0.3) drawLabel(body, x, y, radius);
    }

    // As superfícies mexem na transparência, então a entrada suave é feita em outro canvas
    const layer = document.createElement('canvas');
    function drawSurface(index, x, y, radius, light, detail) {
        if (detail === 1) {
            solarSurfaces.draw(ctx, BODIES[index].id, x, y, radius, time, light);
            return;
        }
        if (layer.width !== canvas.width || layer.height !== canvas.height) {
            layer.width = canvas.width;
            layer.height = canvas.height;
        }
        const layerContext = layer.getContext('2d');
        layerContext.setTransform(1, 0, 0, 1, 0, 0);
        layerContext.clearRect(0, 0, layer.width, layer.height);
        layerContext.setTransform(ctx.getTransform());
        solarSurfaces.draw(layerContext, BODIES[index].id, x, y, radius, time, light);
        ctx.drawImage(layer, 0, 0, lab.width, lab.height);
    }

    function drawLabel(body, x, y, radius) {
        const edge = radius * (body.ring ? 2 : 1);
        ctx.globalAlpha = 1 - zoom / 0.3;
        ctx.beginPath();
        ctx.arc(x, y, edge + 5, 0, Math.PI * 2);
        ctx.strokeStyle = '#f1f3f5';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // O nome fica do lado que tem espaço
        const right = x <= lab.width / 2;
        ctx.font = '700 15px Lato, sans-serif';
        ctx.textAlign = right ? 'left' : 'right';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#2b2b2b';
        ctx.fillStyle = '#f1f3f5';
        const textX = x + (edge + 12) * (right ? 1 : -1);
        ctx.strokeText(body.name, textX, y);
        ctx.fillText(body.name, textX, y);
        ctx.globalAlpha = 1;
    }

    function draw() {
        const camera = view();
        ctx.clearRect(0, 0, lab.width, lab.height);

        if (zoom > 0) {
            ctx.globalAlpha = Math.min(zoom, 1) * 0.7;
            stars.forEach(([x, y, size]) => circle(x * lab.width, y * lab.height, size, '#f1f3f5'));
        }
        if (zoom < 1) {
            ctx.globalAlpha = 1 - zoom;
            for (let index = 1; index < BODIES.length; index++) {
                const radius = orbit(index) * camera.factor;
                ctx.beginPath();
                ctx.ellipse(camera.x, camera.y, radius, radius * TILT, 0, 0, Math.PI * 2);
                ctx.strokeStyle = index === selected ? '#5b9bd5' : '#4a4a4a';
                ctx.lineWidth = index === selected ? 1.5 : 1;
                ctx.stroke();
            }
        }
        ctx.globalAlpha = 1;

        // De trás para a frente: quem está mais baixo na tela está mais perto
        BODIES.map((body, index) => index)
            .sort((a, b) => position(a).y - position(b).y)
            .forEach((index) => drawBody(index, camera));

        clock.textContent = `Tempo simulado: ${duration(days)}`;
    }

    function frame(elapsed) {
        time += elapsed;
        // De perto o tempo passa mais devagar, para a luz do Sol não girar rápido demais
        days += elapsed * lab.value('speed') * (1 - 0.97 * Math.min(zoom, 1));
        draw();
    }

    // ---------- Zoom ----------
    function setZoom(value) {
        zoom = value;
        lab.setValue('zoom', Math.round(zoom * 50));
        draw();
    }

    function stopFlight() {
        if (flight) cancelAnimationFrame(flight.request);
        flight = null;
    }

    // O botão diz o que o próximo clique faz: chegar perto, descer até a superfície ou voltar
    function showNext(level) {
        approach.textContent = ['Aproximar', 'Chegar mais perto', 'Voltar ao sistema'][Math.min(Math.ceil(level), 2)];
    }

    // Leva a câmera até "target". Funciona mesmo com a animação pausada
    function fly(target, onArrive) {
        stopFlight();
        flightTarget = target;
        showNext(target);
        if (reduceMotion) {
            setZoom(target);
            if (onArrive) onArrive();
            return;
        }
        let last = performance.now();
        const move = (now) => {
            const distance = Math.min(Math.max(now - last, 0) / 1000, 0.05) / ZOOM_TIME;
            last = now;
            setZoom(zoom < target ? Math.min(zoom + distance, target) : Math.max(zoom - distance, target));
            if (zoom !== target) {
                flight.request = requestAnimationFrame(move);
                return;
            }
            flight = null;
            if (onArrive) onArrive();
        };
        flight = { request: requestAnimationFrame(move) };
    }

    // ---------- Controles ----------
    function choose(index) {
        const body = BODIES[index];
        selected = index;
        select.value = index;
        facts.textContent = index === SUN
            ? `${body.name}: tem ${number(body.diameter)} km de diâmetro. Caberiam 109 Terras lado a lado. A luz dele leva cerca de 8 minutos para chegar aqui.`
            : `${body.name}: uma volta em torno do Sol leva ${duration(body.days)}. `
                + `Fica a ${number(body.distance)} milhões de km dele, e a luz demora `
                + `${lightTime(body.distance / LIGHT)} para chegar lá. `
                + `Tem ${number(body.diameter)} km de diâmetro.`;
        about.textContent = body.about;
        draw();
    }

    // De perto, a câmera se afasta, troca de astro e se aproxima de novo
    function visit(index) {
        if (zoom === 0 || reduceMotion) {
            stopFlight();
            choose(index);
            return;
        }
        const level = Math.max(Math.ceil(zoom), flightTarget);
        fly(0, () => {
            choose(index);
            fly(level);
        });
    }

    BODIES.forEach((body, index) => select.add(new Option(body.name, index)));
    select.addEventListener('change', () => visit(Number(select.value)));

    function nextLevel() {
        select.value = selected; // Uma viagem interrompida fica onde estava
        const level = flight ? flightTarget : Math.ceil(zoom);
        fly(level >= 2 ? 0 : level + 1);
    }
    approach.addEventListener('click', nextLevel);
    zoomRange.addEventListener('input', () => {
        stopFlight();
        select.value = selected;
        zoom = lab.value('zoom') / 50;
        showNext(zoom);
        draw();
    });

    canvas.addEventListener('click', (event) => {
        const { x, y } = lab.point(event);
        const camera = view();
        const distances = BODIES.map((body, index) => {
            const spot = place(index, camera);
            return Math.hypot(spot.x - x, spot.y - y) - spot.radius;
        });
        const nearest = distances.indexOf(Math.min(...distances));
        if (distances[nearest] > 26) return; // Folga para o dedo
        if (nearest === selected) nextLevel();
        else visit(nearest);
    });

    document.getElementById('reset').addEventListener('click', () => {
        stopFlight();
        days = 0;
        zoom = 0;
        showNext(0);
        lab.setValue('zoom', 0);
        lab.setValue('speed', 30);
        choose(EARTH);
    });

    lab.start();
    choose(EARTH);
})();
