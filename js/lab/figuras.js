// Figuras animadas das explicações do laboratório.
// Cada uma toca uma vez ao aparecer na tela, para no desenho completo e tem um botão para recomeçar.

// Quanto já passou de um trecho da animação, de 0 a 1, com início e fim suaves
function figurePart(time, start, duration) {
    const progress = Math.min(Math.max((time - start) / duration, 0), 1);
    return progress ** 2 * (3 - 2 * progress);
}

function figureLabel(ctx, text, x, y, color, align = 'center') {
    ctx.font = '16px Lato, sans-serif';
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
}

// Botão no canto da figura. Nasce aqui porque, sem JavaScript, não teria o que repetir
function addReplay(canvas, play) {
    const button = document.createElement('button');
    const title = canvas.parentElement.querySelector('figcaption strong');
    button.type = 'button';
    button.className = 'replay';
    button.title = 'Repetir a animação';
    button.setAttribute('aria-label', `Repetir a animação${title ? `: ${title.textContent.replace(/[.:]$/, '')}` : ''}`);
    button.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 3v5h-5"/></svg>';
    button.addEventListener('click', play);
    canvas.after(button);
}

// figures: lista de [id do canvas, função que desenha, duração em segundos]
function createFigures(figures) {
    const box = document.querySelector('.golden-figures');
    if (!('IntersectionObserver' in window)) {
        box.hidden = true;
        return;
    }
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    figures.forEach(([id, paint, duration]) => {
        const canvas = document.getElementById(id);
        const ctx = canvas.getContext('2d');
        let time = 0;
        let last = 0;
        let frame = null;

        function draw() {
            const density = Math.min(window.devicePixelRatio || 1, 2);
            const width = canvas.clientWidth;
            const height = canvas.clientHeight;
            if (!width) return; // A explicação está fechada
            const pixels = [Math.floor(width * density), Math.floor(height * density)];
            if (canvas.width !== pixels[0] || canvas.height !== pixels[1]) [canvas.width, canvas.height] = pixels;
            ctx.setTransform(density, 0, 0, density, 0, 0);
            ctx.clearRect(0, 0, width, height);
            paint(ctx, width, height, time);
        }

        function stop() {
            cancelAnimationFrame(frame);
            frame = null;
        }

        function animate(now) {
            const elapsed = Math.min(Math.max((now - last) / 1000, 0), 0.05); // O primeiro quadro pode vir negativo
            time = Math.min(time + elapsed, duration);
            last = now;
            draw();
            frame = time < duration ? requestAnimationFrame(animate) : null;
        }

        function run() {
            stop();
            last = performance.now();
            frame = requestAnimationFrame(animate);
        }

        new IntersectionObserver((entries) => {
            const visible = entries[entries.length - 1].isIntersecting;
            if (!visible) {
                stop();
                if (!canvas.clientWidth) time = 0; // Fechou: na próxima vez, começa do início
            } else if (calm && !time) {
                time = duration;
                draw();
            } else if (time < duration) {
                run();
            }
        }, { threshold: 0.4 }).observe(canvas);
        window.addEventListener('resize', draw);

        addReplay(canvas, () => {
            time = 0;
            run();
        });
    });
}
