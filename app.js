const storageKey = 'sesion-putting-v1:' + new URL('./', location.href).pathname;
const putters = ['Mizuno Craft', 'TaylorMade Spider Tour'];
const distances = [20, 25, 30];
const directions = { left: 'Izquierda', through: 'Pasó', right: 'Derecha' };
const blank = () => putters.map(() => ({
  gate: [],
  pace: Array.from({ length: 9 }, () => ({ inches: '', direction: 'short' }))
}));
let session = blank();

function storageError() {
  document.querySelector('#guardado').textContent = 'El dispositivo no pudo guardar los resultados.';
}
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(saved) && saved.length === 2 && saved.every(putter =>
    Array.isArray(putter?.gate) && Array.isArray(putter?.pace) && putter.pace.length === 9
  )) session = saved;
} catch {
  storageError();
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(session));
  } catch {
    storageError();
  }
}

document.querySelectorAll('nav button').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('nav button').forEach(option => {
      const selected = option === button;
      option.setAttribute('aria-pressed', selected);
      document.getElementById(option.getAttribute('aria-controls')).hidden = !selected;
    });
  });
});

const views = putters.map((name, index) => {
  const gate = document.createElement('article');
  gate.className = 'card';
  gate.innerHTML = `
    <h3>${name}</h3>
    <p class="score" aria-live="polite"></p>
    <p class="breakdown"></p>
    <div class="actions">
      <button type="button" data-result="left">Izquierda</button>
      <button type="button" data-result="through" class="main-action">Pasó</button>
      <button type="button" data-result="right">Derecha</button>
    </div>
    <button type="button" class="undo">Deshacer último</button>
  `;
  document.querySelector('#tarjetas-salida').append(gate);
  const gateButtons = [...gate.querySelectorAll('[data-result]')];
  const undo = gate.querySelector('.undo');

  function updateGate() {
    const { gate: results } = session[index];
    const passed = results.filter(result => result === 'through').length;
    const left = results.filter(result => result === 'left').length;
    const right = results.length - passed - left;
    gate.querySelector('.score').textContent = `${passed} pasaron · ${results.length}/10 registrados`;
    gate.querySelector('.breakdown').textContent = `Izquierda ${left} · Derecha ${right}`;
    for (const button of gateButtons) button.disabled = results.length >= 10;
    undo.disabled = results.length === 0;
    if (results.length) undo.setAttribute('aria-label', `Deshacer último de ${name}, ${directions[results.at(-1)]}`);
  }

  gateButtons.forEach(button => button.addEventListener('click', () => {
    if (session[index].gate.length < 10) session[index].gate.push(button.dataset.result);
    save();
    updateGate();
  }));
  undo.addEventListener('click', () => {
    session[index].gate.pop();
    save();
    updateGate();
  });

  const pace = document.createElement('article');
  pace.className = 'card';
  pace.innerHTML = `<h3>${name}</h3><p class="score"></p><p class="breakdown"></p><p class="breakdown tendency"></p>`;
  document.querySelector('#tarjetas-distancia').append(pace);
  const fields = [];
  const format = new Intl.NumberFormat('es', { maximumFractionDigits: 1 });

  function updatePace() {
    const attempts = session[index].pace.filter(attempt =>
      attempt.inches !== '' && Number.isFinite(Number(attempt.inches)) && Number(attempt.inches) >= 0);
    const recorded = attempts.map(attempt => Number(attempt.inches));
    const short = attempts.filter(attempt => Number(attempt.inches) > 0 && attempt.direction === 'short').length;
    const long = attempts.filter(attempt => Number(attempt.inches) > 0 && attempt.direction === 'long').length;
    pace.querySelector('.score').textContent = recorded.length
      ? `Error medio ${format.format(recorded.reduce((sum, inches) => sum + inches, 0) / recorded.length)}″`
      : 'Error medio —';
    pace.querySelector('.breakdown').textContent =
      `${recorded.filter(inches => inches <= 24).length} a 24″ o menos · ${recorded.length}/9 registrados`;
    pace.querySelector('.tendency').textContent = `Cortas ${short} · Largas ${long}`;
  }

  distances.forEach((distance, group) => {
    const fieldset = document.createElement('fieldset');
    fieldset.innerHTML = `<legend>${distance} pies</legend>`;
    for (let attempt = 0; attempt < 3; attempt++) {
      const slot = group * 3 + attempt;
      const label = `${name}, ${distance} pies, putt ${attempt + 1}`;
      const row = document.createElement('div');
      row.className = 'attempt';
      row.innerHTML = `<span>Putt ${attempt + 1}</span>
        <input type="number" min="0" step="any" inputmode="decimal" placeholder="pulgs." aria-label="Pulgadas, ${label}">
        <select aria-label="Dirección del error, ${label}">
          <option value="short">Corta</option><option value="long">Larga</option>
        </select>`;
      const input = row.querySelector('input');
      const direction = row.querySelector('select');
      fields.push({ input, direction });
      const record = () => {
        session[index].pace[slot] = {
          inches: input.validity.valid ? input.value : '',
          direction: direction.value
        };
        save();
        updatePace();
      };
      input.addEventListener('input', record);
      direction.addEventListener('change', record);
      fieldset.append(row);
    }
    pace.append(fieldset);
  });

  return () => {
    fields.forEach(({ input, direction }, slot) => {
      input.value = session[index].pace[slot].inches;
      direction.value = session[index].pace[slot].direction;
    });
    updateGate();
    updatePace();
  };
});

views.forEach(refresh => refresh());
document.querySelector('#reiniciar').addEventListener('click', () => {
  const hasResults = session.some(putter => putter.gate.length || putter.pace.some(attempt => attempt.inches !== ''));
  if (!hasResults || !window.confirm('¿Empezar otra sesión y borrar los resultados de esta?')) return;
  session = blank();
  save();
  views.forEach(refresh => refresh());
});

if (window.pwaRegistration) {
  const offline = document.querySelector('#offline');
  window.pwaRegistration.then(() => navigator.serviceWorker.ready)
    .then(() => { offline.textContent = 'Disponible sin conexión.'; })
    .catch(() => { offline.textContent = 'Por ahora, abre la sesión con conexión.'; });
}
