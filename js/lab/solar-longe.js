// Astros desenhados de longe: poucos traços, mas dá para reconhecer cada um.
// As superfícies detalhadas, para ver de perto, ficam em solar-superficies.js.
const solarFar = (function () {
    const TURN = Math.PI * 2;
    let ctx = null;

    function spot(x, y, width, height, color, turn = 0) {
        ctx.beginPath();
        ctx.ellipse(x, y, width, height, turn, 0, TURN);
        ctx.fillStyle = color;
        ctx.fill();
    }
    function band(y, height, color) {
        ctx.fillStyle = color;
        ctx.fillRect(-1, y, 2, height);
    }
    function halfRing(width, height, turn, from, color, thick) {
        ctx.beginPath();
        ctx.ellipse(0, 0, width, height, turn, from, from + Math.PI);
        ctx.strokeStyle = color;
        ctx.lineWidth = thick;
        ctx.stroke();
    }

    const MARKS = {
        mercury() {
            [[-0.4, -0.3, 0.22], [0.3, 0.1, 0.28], [-0.2, 0.5, 0.18], [0.5, -0.5, 0.15]].forEach(([x, y, size]) => spot(x, y, size, size, '#857e77'));
        },
        venus() {
            [-0.6, -0.15, 0.3].forEach((y, index) => spot(index * 0.3 - 0.3, y + 0.1, 0.9, 0.13, '#f3dfb4', -0.2));
        },
        earth() {
            spot(-0.35, -0.25, 0.42, 0.34, '#6fae7b', 0.5);
            spot(0.35, 0.35, 0.3, 0.42, '#6fae7b', -0.3);
            spot(0, -0.95, 0.5, 0.2, WHITE);
            spot(0, 0.98, 0.5, 0.2, WHITE);
        },
        mars() {
            spot(0.1, 0.15, 0.6, 0.2, '#a5543a', 0.2);
            spot(0, -0.95, 0.4, 0.18, WHITE);
        },
        jupiter() {
            [[-0.75, '#b98a66'], [-0.38, '#c79a74'], [0.05, '#b07c58'], [0.5, '#c29470']].forEach(([y, color]) => band(y, 0.2, color));
            spot(0.35, 0.42, 0.24, 0.14, '#c8553d');
        },
        saturn() {
            [[-0.6, '#cdb37d'], [-0.1, '#d6bf8c'], [0.4, '#c4a972']].forEach(([y, color]) => band(y, 0.2, color));
        },
        uranus() {
            spot(0.3, -0.3, 0.5, 0.5, '#c6eef0');
        },
        neptune() {
            band(-0.45, 0.14, '#4a68c8');
            spot(-0.25, 0.2, 0.28, 0.15, '#3a54ab');
            spot(0.3, -0.1, 0.3, 0.05, WHITE);
        },
        pluto() { // O "coração" de gelo fotografado pela sonda New Horizons
            spot(-0.3, -0.5, 0.6, 0.25, '#8a6a52', -0.3);
            spot(0.05, 0.2, 0.34, 0.34, '#f3e8d8');
            spot(0.5, 0.15, 0.32, 0.32, '#f3e8d8');
            ctx.beginPath();
            ctx.moveTo(-0.27, 0.32);
            ctx.lineTo(0.3, 0.9);
            ctx.lineTo(0.8, 0.26);
            ctx.fillStyle = '#f3e8d8';
            ctx.fill();
        }
    };
    const WHITE = '#f1f3f5';

    // ---------- Plutão de perto ----------
    // Números sempre iguais, para ele ter sempre a mesma cara
    const scatter = (amount, seed) => Array.from({ length: amount }, (_, index) => [0.618034, 0.754878, 0.569840]
        .map((step, axis) => (index * step + seed * (axis + 1) * 0.37) % 1));
    const CRATERS = scatter(46, 1);
    const PATCHES = scatter(26, 2);
    const HILLS = scatter(34, 3);

    function heart() {
        ctx.beginPath();
        ctx.moveTo(0.24, 0.02);
        ctx.bezierCurveTo(0.1, -0.24, -0.34, -0.16, -0.32, 0.18);
        ctx.bezierCurveTo(-0.3, 0.46, 0.02, 0.56, 0.16, 0.84);
        ctx.bezierCurveTo(0.34, 0.6, 0.8, 0.48, 0.8, 0.12);
        ctx.bezierCurveTo(0.8, -0.18, 0.38, -0.22, 0.24, 0.02);
        ctx.closePath();
    }

    function plutoClose(light) {
        const haze = ctx.createRadialGradient(0, 0, 0.96, 0, 0, 1.12); // A atmosfera fina é azulada
        haze.addColorStop(0, 'rgba(130, 180, 235, 0.5)');
        haze.addColorStop(1, 'rgba(130, 180, 235, 0)');
        spot(0, 0, 1.12, 1.12, haze);
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, TURN);
        ctx.clip();
        band(-1, 2, '#c4a486');
        PATCHES.forEach(([x, y, size]) => spot(x * 2 - 1, y * 2 - 1, 0.1 + size * 0.2, 0.05 + size * 0.1, size > 0.5 ? 'rgba(222, 196, 166, 0.55)' : 'rgba(150, 112, 84, 0.4)', x * 3));
        // Faixa escura e avermelhada no equador, e gelo claro no polo
        [[-0.85, 0.42, 0.34], [-0.55, 0.5, 0.26], [-0.95, 0.2, 0.25], [0.95, 0.5, 0.2]].forEach(([x, y, size]) => spot(x, y, size, size * 0.6, 'rgba(92, 54, 38, 0.75)', 0.2));
        spot(0.05, -0.95, 0.62, 0.26, 'rgba(240, 225, 200, 0.75)');
        CRATERS.forEach(([x, y, size]) => {
            const [left, top, wide] = [x * 2 - 1, y * 2 - 1, 0.015 + size * size * 0.06];
            spot(left, top, wide, wide, 'rgba(110, 82, 62, 0.6)');
            spot(left + wide * 0.2, top + wide * 0.25, wide * 0.72, wide * 0.72, 'rgba(206, 178, 148, 0.9)');
        });
        heart();
        ctx.fillStyle = '#f2e6d3';
        ctx.fill();
        ctx.save();
        ctx.clip();
        // Placas do gelo de nitrogênio, no lado esquerdo do coração
        ctx.strokeStyle = 'rgba(178, 152, 122, 0.55)';
        ctx.lineWidth = 0.008;
        for (let row = 0; row < 9; row++) {
            for (let column = 0; column < 7; column++) {
                const [x, y] = [-0.34 + column * 0.1 + (row % 2) * 0.05, -0.16 + row * 0.1];
                ctx.beginPath();
                for (let side = 0; side < 6; side++) {
                    const reach = 0.056 + 0.008 * Math.sin(row * 5 + column * 3 + side * 2);
                    ctx.lineTo(x + Math.cos(side * TURN / 6 + 0.5) * reach, y + Math.sin(side * TURN / 6 + 0.5) * reach);
                }
                ctx.closePath();
                ctx.stroke();
            }
        }
        spot(0.62, 0.2, 0.26, 0.42, 'rgba(226, 205, 178, 0.75)', 0.3);
        ctx.restore();
        HILLS.forEach(([x, y, size]) => { // Montanhas de gelo de água na beirada
            const [left, top, tall] = [-0.36 + x * 0.1 + y * 0.28, 0.14 + y * 0.56, 0.03 + size * 0.04];
            ctx.beginPath();
            ctx.moveTo(left - tall, top);
            ctx.lineTo(left, top - tall * 1.3);
            ctx.lineTo(left + tall, top);
            ctx.fillStyle = size > 0.5 ? '#a98e78' : '#8d735f';
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(left - tall * 0.35, top - tall * 0.85);
            ctx.lineTo(left, top - tall * 1.3);
            ctx.lineTo(left + tall * 0.35, top - tall * 0.85);
            ctx.fillStyle = WHITE;
            ctx.fill();
        });
        night(light, 0.5);
        ctx.restore();
    }

    // Noite do lado oposto ao Sol
    function night(light, strength) {
        const [toX, toY] = [Math.cos(light), Math.sin(light)];
        const shade = ctx.createLinearGradient(toX, toY, -toX, -toY);
        shade.addColorStop(0.4, 'rgba(8, 12, 20, 0)');
        shade.addColorStop(strength > 0.6 ? 0.68 : 0.95, `rgba(8, 12, 20, ${strength})`);
        ctx.fillStyle = shade;
        ctx.fillRect(-1.1, -1.1, 2.2, 2.2);
    }

    function sun(time) {
        const glow = ctx.createRadialGradient(0, 0, 0.7, 0, 0, 2.6);
        glow.addColorStop(0, 'rgba(255, 200, 100, 0.55)');
        glow.addColorStop(0.4, 'rgba(255, 180, 80, 0.18)');
        glow.addColorStop(1, 'rgba(255, 170, 70, 0)');
        const beat = 1 + 0.03 * Math.sin(time * 1.5);
        spot(0, 0, 2.6 * beat, 2.6 * beat, glow);
        spot(0, 0, 1, 1, '#ffc658');
        spot(-0.08, -0.08, 0.72, 0.72, '#ffe09a');
    }

    return {
        // light: direção de onde vem a luz do Sol, em radianos
        draw(context, id, color, x, y, radius, light, time) {
            ctx = context;
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(radius, radius);
            if (id === 'sun') {
                sun(time);
                ctx.restore();
                return;
            }
            if (id === 'pluto' && radius > 20) {
                plutoClose(light);
                ctx.restore();
                return;
            }
            const rings = radius > 2;
            if (id === 'saturn' && rings) { // A metade de trás do anel vem antes do planeta
                halfRing(1.9, 0.55, -0.3, Math.PI, '#b9a473', 0.34);
            }
            if (id === 'uranus' && rings) halfRing(0.45, 1.6, 0.25, -Math.PI / 2 + Math.PI, 'rgba(198, 238, 240, 0.6)', 0.07);
            ctx.save();
            ctx.beginPath();
            ctx.arc(0, 0, 1, 0, TURN);
            ctx.fillStyle = color;
            ctx.fill();
            if (radius > 3) {
                ctx.clip();
                MARKS[id]();
                night(light, 0.68);
            }
            ctx.restore();
            if (id === 'saturn' && rings) halfRing(1.9, 0.55, -0.3, 0, '#e6d3a3', 0.34);
            if (id === 'uranus' && rings) halfRing(0.45, 1.6, 0.25, -Math.PI / 2, 'rgba(198, 238, 240, 0.9)', 0.07);
            ctx.restore();
        }
    };
})();
