// ==================== JANELA DE DETALHES ====================
// Abre os detalhes de cada projeto em uma janela.
// Sem JavaScript (ou sem suporte a <dialog>), os detalhes ficam visíveis no próprio card.
const projectDialog = document.getElementById('project-dialog');

if (projectDialog && typeof projectDialog.showModal === 'function') {
    const dialogTitle = document.getElementById('project-dialog-title');
    const dialogBody = projectDialog.querySelector('.dialog-body');

    document.querySelectorAll('.project').forEach((project) => {
        const title = project.querySelector('h3').textContent;
        const stack = project.querySelector('.stack');
        const details = project.querySelector('.project-details');
        const openButton = project.querySelector('.project-open');

        details.hidden = true;
        openButton.hidden = false;
        openButton.setAttribute('aria-label', `Ver detalhes: ${title}`);

        openButton.addEventListener('click', () => {
            dialogTitle.textContent = title;
            dialogBody.replaceChildren(
                stack.cloneNode(true),
                ...[...details.children].map((child) => child.cloneNode(true))
            );
            projectDialog.showModal();
            projectDialog.scrollTop = 0;
        });
    });

    setupDialogClose(projectDialog); // Em js/script.js
}

// ==================== INCLINAÇÃO E LUZ DOS CARDS ====================
// Só com mouse e sem pedido de menos movimento. No toque e no teclado o card fica parado.
const MAX_TILT = 4; // Em graus
const canTilt = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (canTilt) {
    document.querySelectorAll('.project').forEach((project) => {
        let box = null; // Medida com o card reto, em coordenadas da página

        function tilt(event) {
            if (!box) {
                const rect = project.getBoundingClientRect();
                box = { left: rect.left + window.scrollX, top: rect.top + window.scrollY, width: rect.width, height: rect.height };
            }
            const x = Math.min(Math.max((event.pageX - box.left) / box.width, 0), 1);
            const y = Math.min(Math.max((event.pageY - box.top) / box.height, 0), 1);

            // O lado do mouse vem para a frente: assim a borda não foge dele
            project.style.setProperty('--tilt-x', `${(y - 0.5) * 2 * MAX_TILT}deg`);
            project.style.setProperty('--tilt-y', `${(0.5 - x) * 2 * MAX_TILT}deg`);
            project.style.setProperty('--light-x', `${x * 100}%`);
            project.style.setProperty('--light-y', `${y * 100}%`);
            project.classList.add('tilting');
        }

        function reset() {
            box = null;
            project.classList.remove('tilting');
        }

        project.addEventListener('pointermove', tilt);
        project.addEventListener('pointerleave', reset);
        project.addEventListener('click', reset); // A janela de detalhes abre por cima
    });
}
