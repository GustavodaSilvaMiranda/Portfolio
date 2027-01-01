// Modos "Comparar tamanhos" e "Distâncias reais" do sistema solar: aqui tudo está em escala.
// bodies vem de solar.js; paint(index, x, y, raio) desenha um astro com a luz vindo da esquerda.
function createSolarScale({ lab, bodies, stars, paint, number, lightTime }) {
    const { ctx } = lab;
    const TURN = Math.PI * 2;
    const [WHITE, MUTED, GOLD, BLUE] = ['#f1f3f5', '#b9c0c7', '#ffd97a', '#8fc1ee'];

    function write(text, x, y, color, size = 15, align = 'center') {
        ctx.font = `${size >= 20 ? '700 ' : ''}${size}px Lato, sans-serif`;
        ctx.textAlign = align;
        ctx.textBaseline = 'alphabetic';
        ctx.lineWidth = 4;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#1f1f1f';
        ctx.strokeText(text, x, y);
        ctx.fillStyle = color;
        ctx.fillText(text, x, y);
    }

    function sky(shift = 0, streak = 0) {
        ctx.strokeStyle = WHITE;
        ctx.lineCap = 'round';
        stars.forEach(([x, y, size]) => {
            const place = ((x * lab.width - shift * size) % lab.width + lab.width) % lab.width;
            ctx.globalAlpha = 0.5;
            ctx.lineWidth = size * 1.6;
            ctx.beginPath();
            ctx.moveTo(place, y * lab.height);
            ctx.lineTo(place + streak * size + 0.1, y * lab.height);
            ctx.stroke();
        });
        ctx.globalAlpha = 1;
    }

    // ---------- Tamanhos ----------
    // Do maior para o menor, lado a lado
    const order = bodies.map((body, index) => index).sort((a, b) => bodies[b].diameter - bodies[a].diameter);
    const centers = [0];
    order.forEach((index, place) => {
        if (!place) return;
        const [before, after] = [bodies[order[place - 1]].diameter / 2, bodies[index].diameter / 2];
        centers.push(centers[place - 1] + before + after * 1.9 + before * 0.1); // Cabe o anel de Saturno
    });

    // Escala e centro para cada lugar da fila; entre dois lugares, a passagem é suave
    function lens(place) {
        const size = Math.min(lab.width, lab.height) * 0.27;
        const from = Math.min(Math.floor(place), order.length - 1);
        const to = Math.min(from + 1, order.length - 1);
        const part = place - from;
        const spans = [from, to].map((spot) => bodies[order[spot]].diameter / 2 / size); // km por pixel
        const span = spans[0] * (spans[1] / spans[0]) ** part;
        const moved = Math.abs(spans[0] - spans[1]) < spans[0] * 0.02 ? part : (spans[0] - span) / (spans[0] - spans[1]);
        return { span, center: centers[from] + (centers[to] - centers[from]) * moved };
    }

    const compare = {
        placeOf: (index) => order.indexOf(index),
        at: (place) => order[Math.round(place)],

        spots(place) {
            const { span, center } = lens(place);
            return order.map((index, spot) => ({
                index,
                x: lab.width * 0.42 + (centers[spot] - center) / span,
                y: lab.height * 0.47,
                radius: bodies[index].diameter / 2 / span
            }));
        },

        draw(place, selected) {
            sky();
            const spots = this.spots(place).filter(({ x, radius }) => x + radius * 2.3 > 0 && x - radius * 2.3 < lab.width);
            spots.forEach(({ index, x, y, radius }) => paint(index, x, y, Math.max(radius, 0.6)));
            // Nomes: primeiro o escolhido e a Terra; os outros, só se couber
            const taken = [];
            const first = [selected, 3];
            [...spots].sort((a, b) => first.includes(b.index) - first.includes(a.index) || b.radius - a.radius).forEach(({ index, x, y, radius }) => {
                const { name } = bodies[index];
                const half = name.length * 4.6 + 6;
                const middle = Math.min(Math.max(x, half), lab.width - half);
                if (x < 0 || x > lab.width || taken.some(([from, to]) => middle + half > from && middle - half < to)) return;
                taken.push([middle - half, middle + half]);
                const down = Math.min(y + Math.max(radius * (index === 6 ? 1.15 : 1), 1) + 26, lab.height - 50);
                if (radius < 8) { // Pequeno demais: um tracinho mostra onde está
                    ctx.beginPath();
                    ctx.moveTo(x, y + radius + 4);
                    ctx.lineTo(x, down - 14);
                    ctx.strokeStyle = MUTED;
                    ctx.lineWidth = 1;
                    ctx.stroke();
                }
                write(name, middle, down, index === selected ? GOLD : WHITE);
            });
            write('Só os diâmetros estão em escala', lab.width / 2, lab.height - 16, MUTED, 14);
        },

        fact(index) {
            const { name, diameter } = bodies[index];
            const ratio = diameter / bodies[3].diameter;
            if (index === 3) return `${name}: ${number(diameter)} km de diâmetro. Cabem ${number(bodies[0].diameter / diameter)} dela lado a lado na largura do Sol.`;
            if (ratio > 1) return `${name}: ${number(diameter)} km de diâmetro. Na largura dele cabem ${number(ratio, ratio < 20 ? 1 : 0)} Terras lado a lado.`;
            return `${name}: ${number(diameter)} km de diâmetro, ${number(ratio * 100)}% da largura da Terra.`;
        }
    };

    // ---------- Distâncias ----------
    const PIXEL = 1500;        // Quilômetros por pixel, para os astros e para o vazio entre eles
    const END = 6000;          // Fim da régua, em milhões de km
    const LIGHT_SPEED = 260;   // Milhões de km por segundo de animação: cerca de 870 vezes a luz
    const distanceOf = (index) => bodies[index].distance || 0;
    let light = null; // Distância que o pulso de luz já percorreu
    let lastPlace = 0;
    let drift = 0;

    const rulerX = (distance) => 16 + distance / END * (lab.width - 32);
    const rulerY = () => lab.height - 62;

    function drawRuler(place) {
        const y = rulerY();
        ctx.fillStyle = 'rgba(20, 20, 20, 0.85)';
        ctx.fillRect(0, y - 42, lab.width, lab.height - y + 42);
        ctx.fillStyle = '#5a636c';
        ctx.fillRect(16, y, lab.width - 32, 1);
        const narrow = lab.width < 500;
        bodies.forEach((body, index) => {
            const x = rulerX(distanceOf(index));
            ctx.beginPath();
            ctx.arc(x, y, index === 0 ? 6 : index < 5 ? 2.5 : 4, 0, TURN);
            ctx.fillStyle = body.color;
            ctx.fill();
            if (index > 4) write(body.name, Math.min(x, lab.width - 24) + (narrow ? { 5: -12, 6: 9 }[index] || 0 : 0), y + 24, MUTED, narrow ? 12 : 14);
        });
        write(narrow ? 'Sol, Mercúrio, Vênus, Terra e Marte' : 'Sol, Mercúrio, Vênus, Terra e Marte: todos aqui', 10, y + 46, MUTED, narrow ? 12 : 14, 'left');
        const x = rulerX(place);
        ctx.beginPath();
        ctx.moveTo(x, y - 8);
        ctx.lineTo(x - 7, y - 21);
        ctx.lineTo(x + 7, y - 21);
        ctx.fillStyle = light === null ? GOLD : MUTED;
        ctx.fill();
        if (light !== null) {
            const front = rulerX(Math.min(light, END));
            ctx.fillStyle = GOLD;
            ctx.fillRect(16, y - 1, front - 16, 3);
            ctx.beginPath();
            ctx.arc(front, y, 7, 0, TURN);
            ctx.fill();
        }
    }

    function drawLight() {
        const narrow = lab.width < 500;
        const minutes = Math.min(light, distanceOf(9)) / 17.99;
        const clock = `${Math.floor(minutes / 60)} h ${String(Math.floor(minutes % 60)).padStart(2, '0')} min`;
        write(clock, lab.width / 2, narrow ? 34 : 64, GOLD, narrow ? 24 : 38);
        write('desde que a luz saiu do Sol', lab.width / 2, narrow ? 54 : 92, MUTED, narrow ? 13 : 15);
        const top = narrow ? 82 : 136;
        const row = narrow ? 24 : 40;
        bodies.slice(1).forEach((body, place) => {
            if (light < body.distance) return;
            const column = Math.floor(place / 5);
            const x = lab.width * (column ? 0.55 : 0.05);
            const y = top + place % 5 * row;
            ctx.beginPath();
            ctx.arc(x + 5, y - 5, 5, 0, TURN);
            ctx.fillStyle = body.color;
            ctx.fill();
            write(narrow ? `${body.name}: ${lightTime(body.distance / 17.99).replace(' minutos', ' min')}` : `${body.name}: ${lightTime(body.distance / 17.99)}`, x + 16, y, WHITE, narrow ? 12 : 16, 'left');
        });
    }

    const journey = {
        END,
        distanceOf,
        lightOn: () => light !== null,
        setLight(on) { light = on ? 0 : null; },

        // Devolve verdadeiro quando o pulso termina
        advance(elapsed) {
            if (light === null || light > distanceOf(9)) return false;
            light += elapsed * LIGHT_SPEED;
            return light > distanceOf(9);
        },

        // Astro mais perto de um ponto clicado na régua, ou nada
        pick(x, y) {
            if (y < rulerY() - 30) return null;
            const near = bodies.map((body, index) => Math.abs(rulerX(distanceOf(index)) - x));
            const best = near.indexOf(Math.min(...near));
            return near[best] < 26 ? best : null;
        },

        draw(place) {
            const moved = (place - lastPlace) * 1e6 / PIXEL;
            lastPlace = place;
            drift = (drift + Math.min(Math.max(moved, -90), 90)) % 1e5;
            sky(drift, Math.min(Math.abs(moved), 60));
            const narrow = lab.width < 500;
            const middle = (rulerY() - 42) * 0.55;
            if (light !== null) {
                drawLight();
                drawRuler(place);
                return;
            }
            let near = null;
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, lab.width, rulerY() - 42);
            ctx.clip();
            bodies.forEach((body, index) => {
                const x = lab.width / 2 + (distanceOf(index) - place) * 1e6 / PIXEL;
                const radius = body.diameter / 2 / PIXEL;
                if (x + radius * 2.3 < 0 || x - radius * 2.3 > lab.width) return;
                near = { body, x, radius };
                paint(index, x, middle, Math.max(radius, 1));
            });
            ctx.restore();
            write(`A ${number(place, place < 10 ? 1 : 0)} ${place > 0 && place < 1.95 ? 'milhão' : 'milhões'} de km do Sol`, 14, 26, WHITE, narrow ? 14 : 16, 'left');
            if (near) {
                write(near.body.name, Math.min(Math.max(near.x, 40), lab.width - 40), Math.min(middle + near.radius + 28, rulerY() - 54), GOLD, 16);
                return drawRuler(place);
            }
            const next = bodies.findIndex((body, index) => distanceOf(index) > place);
            write('Vazio', lab.width / 2, middle, MUTED, narrow ? 24 : 34);
            if (next > 0) {
                const screens = (distanceOf(next) - place) * 1e6 / PIXEL / lab.width;
                write(`${Math.round(screens) <= 1 ? 'Falta 1 quadro' : `Faltam ${number(screens)} quadros`} como este até ${next === 3 ? 'a ' : ''}${bodies[next].name}`, lab.width / 2, middle + 28, MUTED, narrow ? 13 : 16);
            }
            return drawRuler(place);
        },

        fact(index) {
            const body = bodies[index];
            if (!index) return 'Neste modo, tamanhos e distâncias usam a mesma escala. Por isso o quadro fica vazio quase o tempo todo.';
            const before = distanceOf(index) - distanceOf(index - 1);
            return `${body.name}: fica a ${number(body.distance, 1)} milhões de km do Sol${index === 1 ? '' : ` e a ${number(before)} milhões da órbita anterior`}. A luz do Sol demora ${lightTime(body.distance / 17.99)} para chegar.`;
        }
    };

    return { compare, journey };
}
