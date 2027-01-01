// Parte comum dos experimentos: tamanho do canvas, controles e laço de animação.
// O laço só roda sem pausa e com o canvas na tela.
function createLab({ onResize, onFrame }) {
    const canvas = document.getElementById('space');
    const ctx = canvas.getContext('2d');
    const pauseButton = document.getElementById('pause');
    const ranges = document.querySelectorAll('.lab-controls input[type="range"]');

    let visible = true;
    let frame = null;
    let last = 0;

    const lab = {
        canvas,
        ctx,
        width: 0,
        height: 0,
        // Quem pede menos movimento decide quando começar
        paused: window.matchMedia('(prefers-reduced-motion: reduce)').matches,

        value: (id) => Number(document.getElementById(id).value),

        setValue(id, value) {
            document.getElementById(id).value = value;
            showValues();
        },

        // Onde o clique caiu, em pixels do canvas
        point(event) {
            const rect = canvas.getBoundingClientRect();
            return {
                x: event.clientX - rect.left - canvas.clientLeft,
                y: event.clientY - rect.top - canvas.clientTop
            };
        },

        start() {
            showValues();
            resize();
            updateLoop();
        }
    };

    function showValues() {
        ranges.forEach((range) => {
            document.getElementById(`${range.id}-value`).textContent = range.value + (range.dataset.unit || '');
        });
    }

    function resize() {
        const density = Math.min(window.devicePixelRatio || 1, 2);
        lab.width = canvas.clientWidth;
        lab.height = canvas.clientHeight;
        // Para baixo: com a tela em 125%, um pixel a mais na borda nunca seria apagado por inteiro e juntaria riscos
        canvas.width = Math.floor(lab.width * density);
        canvas.height = Math.floor(lab.height * density);
        ctx.setTransform(density, 0, 0, density, 0, 0);
        onResize();
    }

    function animate(now) {
        frame = requestAnimationFrame(animate);
        const elapsed = Math.min((now - last) / 1000, 0.05);
        last = now;
        onFrame(elapsed);
    }

    function updateLoop() {
        const run = !lab.paused && visible;
        if (run && frame === null) {
            last = performance.now();
            frame = requestAnimationFrame(animate);
        } else if (!run && frame !== null) {
            cancelAnimationFrame(frame);
            frame = null;
        }
        pauseButton.textContent = lab.paused ? 'Continuar' : 'Pausar';
    }

    ranges.forEach((range) => range.addEventListener('input', showValues));
    pauseButton.addEventListener('click', () => {
        lab.paused = !lab.paused;
        updateLoop();
    });
    window.addEventListener('resize', resize);
    if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
            visible = entries[entries.length - 1].isIntersecting;
            updateLoop();
        }).observe(canvas);
    }

    return lab;
}
