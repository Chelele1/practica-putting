const storageKey = 'sesion-putting-v1:' + new URL('./', location.href).pathname;
const putters = ['Mizuno Craft', 'TaylorMade Spider Tour'];
const distances = [20, 25, 30];
const directions = { left: 'Izquierda', through: 'Pasó', right: 'Derecha' };
const format = new Intl.NumberFormat('es', { maximumFractionDigits: 2 });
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
    if (button.getAttribute('aria-controls') === 'resultados') {
      reportStatus.textContent = '';
      updateReport();
    }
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
  `;
  document.querySelector('#tarjetas-salida').append(gate);
  const gateButtons = [...gate.querySelectorAll('[data-result]')];

  function updateGate() {
    const { gate: results } = session[index];
    const passed = results.filter(result => result === 'through').length;
    const left = results.filter(result => result === 'left').length;
    const right = results.length - passed - left;
    gate.querySelector('.score').textContent = `${passed} pasaron · ${results.length}/10 registrados`;
    gate.querySelector('.breakdown').textContent = `Izquierda ${left} · Derecha ${right}`;
    for (const button of gateButtons) button.disabled = results.length >= 10;
  }

  gateButtons.forEach(button => button.addEventListener('click', () => {
    if (session[index].gate.length < 10) session[index].gate.push(button.dataset.result);
    save();
    updateGate();
  }));

  const pace = document.createElement('article');
  pace.className = 'card';
  pace.innerHTML = `<h3>${name}</h3><p class="score"></p>`;
  document.querySelector('#tarjetas-distancia').append(pace);
  const fields = [];
  function updatePace() {
    const summary = summarizePace(session[index].pace);
    pace.querySelector('.score').textContent = summary.progress;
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
        <input type="number" min="0" step="any" inputmode="decimal" placeholder="Pulgadas" aria-label="Pulgadas, ${label}">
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

function summarizePace(pace) {
  const attempts = pace.filter(attempt => attempt.inches !== '' &&
    Number.isFinite(Number(attempt.inches)) && Number(attempt.inches) >= 0);
  const inches = attempts.map(attempt => Number(attempt.inches));
  const short = attempts.filter(attempt => Number(attempt.inches) > 0 && attempt.direction === 'short').length;
  const long = attempts.filter(attempt => Number(attempt.inches) > 0 && attempt.direction === 'long').length;
  return {
    average: inches.length
      ? `Error medio ${format.format(inches.reduce((sum, value) => sum + value, 0) / inches.length)}″`
      : 'Error medio —',
    count: `${inches.filter(value => value <= 24).length} a 24″ o menos`,
    progress: `${inches.length}/9 registrados`,
    tendency: `Cortas ${short} · Largas ${long}`
  };
}

const playerName = document.querySelector('#jugador');
const report = document.querySelector('#reporte');
const reportLabel = document.querySelector('#titulo-reporte');
const reportStatus = document.querySelector('#estado-reporte');
const share = document.querySelector('#compartir');
const copy = document.querySelector('#copiar');
const playerKey = storageKey + ':jugador';
try {
  playerName.value = localStorage.getItem(playerKey) || '';
} catch {
  storageError();
}

function hasResults() {
  return session.some(putter => putter.gate.length || putter.pace.some(attempt => attempt.inches !== ''));
}

function updateReport() {
  const ready = hasResults();
  share.disabled = !ready;
  copy.disabled = !ready;
  if (!ready) {
    report.value = 'Todavía no hay putts registrados.';
    return;
  }
  const name = playerName.value.trim();
  const lines = ['Sesión de putting', name ? `Jugador: ${name}` : '', ''];
  putters.forEach((putter, index) => {
    const { gate, pace } = session[index];
    const gateCount = result => gate.filter(entry => entry === result).length;
    const summary = summarizePace(pace);
    lines.push(putter,
      `6 pies: ${gateCount('through')} pasaron · ${gateCount('left')} izquierda · ${gateCount('right')} derecha · ${gate.length}/10 registrados`,
      `Putts de 6 pies: ${gate.map((entry, attempt) => `${attempt + 1}. ${directions[entry]}`).join(' · ') || 'Sin registrar'}`);
    distances.forEach((distance, index) => {
      const attempts = pace.slice(index * 3, index * 3 + 3).map((attempt, slot) => {
        const inches = Number(attempt.inches);
        const result = attempt.inches === '' ? 'Sin registrar' : inches === 0 ? 'En la línea'
          : `${format.format(inches)}″ ${attempt.direction === 'long' ? 'larga' : 'corta'}`;
        return `${slot + 1}. ${result}`;
      });
      lines.push(`${distance} pies: ${attempts.join(' · ')}`);
    });
    lines.push(`${summary.average} · ${summary.count} · ${summary.progress}`, summary.tendency, '');
  });
  report.value = lines.join('\n').trimEnd();
}

function selectReport() {
  reportLabel.hidden = false;
  report.hidden = false;
  report.focus();
  report.select();
  reportStatus.textContent = 'Mantén pulsado el texto seleccionado y toca «Copiar».';
}

playerName.addEventListener('input', () => {
  try {
    localStorage.setItem(playerKey, playerName.value);
  } catch {
    storageError();
  }
  updateReport();
});

copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(report.value);
    reportStatus.textContent = 'Reporte copiado. Pégalo en el mensaje para tu instructora.';
  } catch {
    selectReport();
  }
});

share.addEventListener('click', async () => {
  if (typeof navigator.share !== 'function') {
    selectReport();
    return;
  }
  try {
    await navigator.share({ text: report.value });
  } catch (error) {
    if (error.name !== 'AbortError') selectReport();
  }
});

views.forEach(refresh => refresh());
updateReport();
