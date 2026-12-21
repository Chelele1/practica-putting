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
let history = [];

function storageError() {
  document.querySelector('#guardado').textContent = 'El dispositivo no pudo guardar los resultados.';
}
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  const current = Array.isArray(saved) ? saved : saved?.current;
  if (Array.isArray(current) && current.length === 2 && current.every(putter =>
    Array.isArray(putter?.gate) && Array.isArray(putter?.pace) && putter.pace.length === 9
  )) session = current;
  if (Array.isArray(saved?.history)) history = saved.history;
} catch {
  storageError();
}

function save(current = session, archive = history) {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ current, history: archive }));
    return true;
  } catch {
    storageError();
    return false;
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
    <p class="note gate-complete" hidden>Serie de 6 pies completada. Para registrar otra, ve a <strong>Resultados → Nueva práctica</strong>.</p>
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
    const complete = results.length >= 10;
    gate.querySelector('.gate-complete').hidden = !complete;
    for (const button of gateButtons) button.disabled = complete;
  }

  gateButtons.forEach(button => button.addEventListener('click', () => {
    if (session[index].gate.length >= 10) return;
    session[index].gate.push(button.dataset.result);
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
const send = document.querySelector('#enviar-sheets');
const newPractice = document.querySelector('#nueva-practica');
const practice = document.querySelector('#practica');
const historyPanel = document.querySelector('#historial');
const playerKey = storageKey + ':jugador';
const submissionKey = storageKey + ':envio';
const sheetsEndpoint = 'https://script.google.com/macros/s/AKfycbxXTs2EzsmYhZiRhXJvBHd8rZ27DI3W9wWYsJjjfSTRruvUcQhkrZaDDGTDer5vRkKs/exec';
let submission;
let sending = false;
try {
  playerName.value = localStorage.getItem(playerKey) || '';
  submission = JSON.parse(localStorage.getItem(submissionKey));
} catch {
  storageError();
}

function hasResults() {
  return session.some(putter => putter.gate.length || putter.pace.some(attempt => attempt.inches !== ''));
}

function sheetsResults() {
  const intentos = session.flatMap(({ gate, pace }, index) => {
    const palo = putters[index];
    const line = gate.map((resultado, attempt) => ({ palo, pies: 6, intento: attempt + 1, resultado }));
    const distance = pace.flatMap(({ inches, direction }, slot) => inches === '' ? [] : [{
      palo, pies: distances[Math.floor(slot / 3)], intento: slot % 3 + 1,
      resultado: direction, pulgadas: Number(inches)
    }]);
    return [...line, ...distance];
  });
  return { alumno: playerName.value.trim(), intentos };
}

function storeSubmission(next) {
  localStorage.setItem(submissionKey, JSON.stringify(next));
  submission = next;
}

function updateHistory() {
  practice.innerHTML = '<option value="">Práctica actual</option>';
  history.forEach(({ date }, index) => {
    const option = document.createElement('option');
    option.value = String(index);
    const label = new Date(date).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' });
    option.textContent = `Práctica anterior ${index + 1} · ${label}`;
    practice.append(option);
  });
  practice.value = '';
  historyPanel.hidden = history.length === 0;
}

function updateReport() {
  const archived = practice.value === '' ? null : history[Number(practice.value)];
  const ready = hasResults();
  share.disabled = !ready && !archived;
  copy.disabled = !ready && !archived;
  send.disabled = !ready || sending || Boolean(archived);
  send.hidden = Boolean(archived);
  newPractice.hidden = !ready || Boolean(archived);
  newPractice.disabled = sending;
  if (archived) {
    report.value = archived.report;
    return;
  }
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

practice.addEventListener('change', () => {
  reportStatus.textContent = '';
  updateReport();
});

newPractice.addEventListener('click', () => {
  if (practice.value !== '' || !hasResults() || sending) return;
  if (!window.confirm('¿Guardar el reporte actual y abrir una práctica nueva?')) return;
  updateReport();
  const nextSession = blank();
  const nextHistory = [...history, { date: new Date().toISOString(), report: report.value }];
  if (!save(nextSession, nextHistory)) return;
  session = nextSession;
  history = nextHistory;
  updateHistory();
  views.forEach(refresh => refresh());
  updateReport();
  document.querySelector('nav [aria-controls="salida"]').click();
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

send.addEventListener('click', async () => {
  if (practice.value !== '') return;
  const results = sheetsResults();
  if (!results.alumno) {
    reportStatus.textContent = 'Escribe tu nombre antes de enviar los resultados.';
    playerName.focus();
    return;
  }
  if (!results.intentos.length || sending) return;
  if (navigator.onLine === false) {
    reportStatus.textContent = 'Conéctate a internet y vuelve a tocar «Enviar a Google Sheets».';
    return;
  }

  const snapshot = JSON.stringify(history.length ? { ...results, practica: history.length + 1 } : results);
  if (submission?.snapshot === snapshot && submission.confirmed) {
    reportStatus.textContent = 'Estos resultados ya están confirmados en Google Sheets.';
    return;
  }
  const pending = submission?.snapshot === snapshot ? submission
    : { id: crypto.randomUUID(), snapshot, confirmed: false };
  try {
    storeSubmission(pending);
  } catch {
    reportStatus.textContent = 'No se pudo preparar un envío seguro. Puedes compartir el reporte.';
    return;
  }

  sending = true;
  send.disabled = true;
  newPractice.disabled = true;
  reportStatus.textContent = 'Enviando resultados…';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(sheetsEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ app: 'CHQ_PUTTING', id: pending.id, ...results }),
      signal: controller.signal
    });
    const ack = await response.json();
    if (!response.ok || ack.ok !== true || ack.id !== pending.id) throw new Error('Sin confirmación');
    storeSubmission({ ...pending, confirmed: true });
    reportStatus.textContent = 'Resultados confirmados en Google Sheets.';
  } catch {
    reportStatus.textContent = 'Google Sheets no confirmó el envío. Puedes volver a intentarlo.';
  } finally {
    clearTimeout(timeout);
    sending = false;
    updateReport();
  }
});

views.forEach(refresh => refresh());
updateHistory();
updateReport();
