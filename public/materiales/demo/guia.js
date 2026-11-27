document.querySelectorAll('[data-print]').forEach(button => {
  button.hidden = false;
  button.addEventListener('click', () => window.print());
});

for (const form of document.querySelectorAll('[data-check]')) {
  const feedback = form.querySelector('[role="status"]');
  form.querySelector('button[type="submit"]').hidden = false;
  form.addEventListener('submit', event => {
    event.preventDefault();
    const choice = form.querySelector('input:checked');
    if (!choice) return;
    const correct = choice.hasAttribute('data-correct');
    feedback.dataset.correct = String(correct);
    feedback.textContent = (correct ? 'Correcto. ' : 'Revisa tu respuesta. ') + choice.dataset.feedback;
  });
  form.addEventListener('change', () => {
    feedback.textContent = '';
    delete feedback.dataset.correct;
  });
}
