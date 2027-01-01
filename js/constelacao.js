// Constelação de habilidades: cada tecnologia da lista vira um ponto ligado às outras.
// Os dados ficam no HTML (ver o comentário da seção Habilidades em index.html).
// Em telas estreitas, ou sem JavaScript, aparece só a lista.
(function () {
    const skills = document.querySelector('.skills');
    if (!skills || !('IntersectionObserver' in window) || !('ResizeObserver' in window)) return;

    const SVG = 'http://www.w3.org/2000/svg';
    const FLOAT = 5; // Quanto cada ponto flutua, em pixels
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function create(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text) element.textContent = text;
        return element;
    }

    // ---------- Dados ----------
    const stars = new Map();
    skills.querySelectorAll('li[data-position]').forEach((item, index) => {
        const [x, y] = item.dataset.position.split(' ').map(Number);
        const name = item.textContent.trim();
        stars.set(name, {
            name, x, y,
            phase: index * 1.7,
            group: item.closest('.skill-group').querySelector('h3').textContent,
            summary: item.dataset.summary || '',
            links: (item.dataset.links || '').split(',').map((link) => link.trim()).filter(Boolean),
            near: new Set()
        });
    });
    if (!stars.size) return;

    const lines = [];
    stars.forEach((star) => star.links.forEach((name) => {
        const other = stars.get(name);
        if (!other || other === star || star.near.has(name)) return; // Nome errado ou ligação repetida
        star.near.add(name);
        other.near.add(star.name);
        lines.push({ a: star, b: other, element: document.createElementNS(SVG, 'line') });
    }));

    // ---------- Elementos ----------
    const container = skills.parentElement;
    const map = create('div', 'constellation');
    const sky = create('div', 'sky');
    const svg = document.createElementNS(SVG, 'svg');
    const panel = create('div', 'star-panel');
    const toggle = create('button', 'btn btn-outline skills-toggle', 'Ver em lista');

    sky.setAttribute('role', 'group');
    sky.setAttribute('aria-label', 'Constelação de habilidades');
    svg.setAttribute('aria-hidden', 'true');
    panel.setAttribute('aria-live', 'polite');
    toggle.type = 'button';

    lines.forEach((line) => svg.append(line.element));
    sky.append(svg);
    stars.forEach((star) => {
        star.button = create('button', 'star', star.name);
        star.button.type = 'button';
        star.button.addEventListener('click', () => select(star));
        star.button.addEventListener('pointerenter', () => highlight(star));
        star.button.addEventListener('pointerleave', () => highlight(selected));
        star.button.addEventListener('focus', () => highlight(star));
        star.button.addEventListener('blur', () => highlight(selected));
        sky.append(star.button);
    });
    map.append(sky, panel);
    skills.before(map);
    skills.after(toggle);
    container.classList.add('has-constellation');

    toggle.addEventListener('click', () => {
        const list = container.classList.toggle('show-list');
        toggle.textContent = list ? 'Ver constelação' : 'Ver em lista';
    });

    // ---------- Seleção ----------
    let selected = null;

    function highlight(star) {
        stars.forEach((other) => {
            other.button.classList.toggle('on', other === star);
            other.button.classList.toggle('near', star.near.has(other.name));
        });
        lines.forEach((line) => line.element.classList.toggle('on', line.a === star || line.b === star));
    }

    function select(star) {
        selected = star;
        stars.forEach((other) => other.button.setAttribute('aria-pressed', String(other === star)));
        highlight(star);

        panel.replaceChildren(create('h3', '', star.name), create('p', 'star-group', star.group));
        if (star.summary) panel.append(create('p', '', star.summary));
        if (star.near.size) {
            panel.append(create('h4', '', 'Conecta com'), create('p', '', [...star.near].join(', ')));
        }

        const projects = [...document.querySelectorAll('.project')].filter((project) =>
            [...project.querySelectorAll('.stack li')].some((item) => item.textContent.trim() === star.name));
        if (projects.length) panel.append(create('h4', '', 'Projetos relacionados'));
        projects.forEach((project) => {
            const link = create('button', 'star-project', project.querySelector('h3').textContent);
            link.type = 'button';
            link.addEventListener('click', () => {
                const open = project.querySelector('.project-open');
                if (open.hidden) project.scrollIntoView(); // Navegador sem <dialog>
                else open.click();
            });
            panel.append(link);
        });
    }

    // ---------- Desenho ----------
    let width = 0;
    let height = 0;
    let time = 0;

    function draw() {
        stars.forEach((star) => {
            star.px = star.x / 100 * width + (calm ? 0 : Math.sin(time * 0.6 + star.phase) * FLOAT);
            star.py = star.y / 100 * height + (calm ? 0 : Math.cos(time * 0.5 + star.phase) * FLOAT);
            star.button.style.transform = `translate(${star.px}px, ${star.py}px) translateX(-50%)`;
        });
        lines.forEach(({ a, b, element }) => {
            element.setAttribute('x1', a.px);
            element.setAttribute('y1', a.py);
            element.setAttribute('x2', b.px);
            element.setAttribute('y2', b.py);
        });
    }

    new ResizeObserver(() => {
        width = sky.clientWidth;
        height = sky.clientHeight;
        if (width) draw();
    }).observe(sky);

    // Só flutua quando está na tela, e para com o mouse ou o foco em cima, para facilitar o clique
    let frame = null;
    let last = 0;

    function animate(now) {
        frame = requestAnimationFrame(animate);
        const elapsed = Math.min((now - last) / 1000, 0.1);
        last = now;
        if (sky.matches(':hover') || sky.contains(document.activeElement)) return;
        time += elapsed;
        draw();
    }

    if (!calm) {
        new IntersectionObserver((entries) => {
            const visible = entries[entries.length - 1].isIntersecting;
            if (visible && frame === null) {
                last = performance.now();
                frame = requestAnimationFrame(animate);
            } else if (!visible && frame !== null) {
                cancelAnimationFrame(frame);
                frame = null;
            }
        }).observe(sky);
    }

    // Começa com a tecnologia que tem mais ligações
    select([...stars.values()].reduce((best, star) => (star.near.size > best.near.size ? star : best)));
})();
