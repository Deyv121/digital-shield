const $ = s => document.querySelector(s);
const entry = $('#input'), view = $('#view'), dialog = $('#dialog');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));
const link = (route, label, cls = 'action') => '<a class="' + cls + '" href="#' + route + '">' + label + '</a>';
const button = (id, label) => '<button id="' + id + '">' + label + '</button>';
function read(key, initial) {
    try {
        return JSON.parse(sessionStorage.getItem('ds-' + key)) ?? initial;
    }
    catch {
        return initial;
    }
}
function save(key, value) {
    try {
        sessionStorage.setItem('ds-' + key, JSON.stringify(value));
    }
    catch {
    }
}
let contact = read('contact', null), prefs = read('alerts', null), large = read('large', false), profile = null, account = null;
let editingResult = false;
let mode = 'msg', result = null, message = '', selected = new Set(), timer, recognizer, alertTime = '', feedback = null, previous = '';
// HU-046 | Preferencia de tamaño del texto.
function resize() {
    document.documentElement.style.fontSize = large ? '125%' : '100%';
}
resize();
// HU-015, HU-021 | Limpiar el campo y actualizar el contador.
function sync() {
    entry.value = entry.value.slice(0, 1500);
    $('#count').textContent = entry.value.length + ' / 1500';
    $('#count').classList.toggle('near', entry.value.length >= 1350);
    $('#analyze').disabled = !entry.value.trim();
    $('#clear').hidden = !entry.value;
}
function setText(t) {
    entry.value = t;
    sync();
}
function note(t) {
    $('#entryStatus').textContent = t;
}
function popup(html) {
    $('#dialogBody').innerHTML = html;
    dialog.showModal();
}
$('#closeDialog').onclick = () => dialog.close();
dialog.onclick = e => {
    if (e.target === dialog)
        dialog.close();
};
function stopVoice() {
    if (recognizer) {
        const active = recognizer;
        recognizer = null;
        active.onresult = null;
        active.onerror = null;
        active.onend = null;
        active.abort();
    }
    $('#mic').textContent = '🎙 Dictar por voz';
}
// HU-009, HU-024 | Borrar el contenido de la consulta anterior.
function reset() {
    stopVoice();
    setText('');
    result = null;
    message = '';
    feedback = null;
    alertTime = '';
    selected.clear();
    note('');
}
entry.oninput = sync;
$('#clear').onclick = () => {
    stopVoice();
    setText('');
    entry.focus();
};
$('#paste').onclick = async () => {
    try {
        setText(await navigator.clipboard.readText());
    }
    catch {
        note('Mantén presionado el campo y elige Pegar. En computadora puedes usar Ctrl + V.');
    }
    entry.focus();
};
// HU-020 | Mostrar ayuda para copiar y pegar.
$('#copyHelp').onclick = () => popup(("<h2>Cómo copiar y pegar</h2>"
    + "<ol>"
    + "<li>Mantén presionado el mensaje en WhatsApp y elige Copiar.</li>"
    + "<li>Vuelve aquí, mantén presionado el campo y elige Pegar.</li>"
    + "</ol>"));
// HU-001 a HU-003 | Alternar entre mensaje, enlace y llamada.
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
    if (mode === b.dataset.mode)
        return;
    mode = b.dataset.mode;
    stopVoice();
    setText('');
    note('');
    document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const call = mode === 'call';
    $('#entryLabel').textContent = call ? 'Descripción de la llamada' : 'Mensaje o enlace';
    entry.placeholder = call ? 'Me dijeron que gané un premio y debía depositar…' : 'Pega aquí el mensaje o enlace sospechoso.';
    $('#prompts').hidden = !call;
    entry.focus();
});
// HU-022 | Sugerencias para describir una llamada.
['Me dijeron que gané un premio y debía depositar dinero.', 'Fingen ser mi banco y me piden un código.', 'Fingen ser un familiar y me piden un Yape urgente.'].forEach(t => {
    const b = document.createElement('button');
    b.textContent = t;
    b.onclick = () => {
        setText(t);
        entry.focus();
    };
    $('#prompts').append(b);
});
// HU-004 | Controlar el micrófono y mostrar la transcripción.
const mic = document.querySelector('#mic');
mic.onclick = () => {
    if (recognizer) {
        recognizer.stop();
        return;
    }
    const Voice = navigator.mediaDevices?.getUserMedia && window.MediaRecorder && window.AudioContext ? LocalSpeechRecognition : null;
    if (!Voice || !window.isSecureContext) {
        note('El dictado requiere grabación de audio desde HTTPS.');
        return;
    }
    popup('<h2>Dictar por voz</h2><p>Omite claves y códigos. La transcripción se hace en tu dispositivo. La primera vez se descarga el modelo de voz.</p>'
        + '<div class="actions">'
        + (Voice && window.isSecureContext ? button('startMic', 'Activar micrófono') : '')
        + '</div>');
    const startMic = document.querySelector('#startMic');
    if (!startMic)
        return;
    startMic.onclick = async () => {
        dialog.close();
        entry.focus();
        const session = new Voice();
        recognizer = session;
        session.lang = navigator.languages.find(language => /^es(-|$)/i.test(language)) || 'es-ES';
        session.interimResults = true;
        const initialText = entry.value;
        let receivedWords = false;
        session.onstart = () => note('Escuchando. Pulsa Detener dictado al terminar.');
        session.onresult = event => {
            const words = Array.from(event.results, item => item[0].transcript).join(' ').trim();
            receivedWords ||= Boolean(words);
            setText([initialText, words].filter(Boolean).join(' '));
        };
        session.onerror = event => {
            const reasons = {
                'not-allowed': 'El navegador bloqueó el micrófono. Permítelo en los ajustes del sitio y vuelve a intentar.',
                'audio-capture': 'No se encontró un micrófono disponible. Revisa el dispositivo de entrada.',
                'service-not-allowed': 'Este navegador bloqueó el servicio de reconocimiento de voz.',
                network: 'No se pudo transcribir. Comprueba tu conexión para la primera descarga del modelo y vuelve a intentarlo.',
                'no-speech': 'No se detectó voz. Acércate al micrófono e intenta otra vez.',
                'language-not-supported': 'El servicio del navegador no admite este idioma de dictado.'
            };
            note((reasons[event.error] || 'Se interrumpió el dictado.'));
        };
        session.onend = () => {
            if (recognizer !== session)
                return;
            recognizer = null;
            mic.textContent = '🎙 Dictar por voz';
            if (document.querySelector('#entryStatus').textContent.startsWith('Escuchando')) {
                note(receivedWords ? 'Dictado terminado. Revisa el texto antes de analizar.' : 'No se detectó voz. Intenta nuevamente.');
            }
        };
        try {
            note('Iniciando dictado…');
            session.start();
            mic.textContent = 'Detener dictado';
        }
        catch {
            recognizer = null;
            note('No se pudo iniciar el dictado en este navegador.');
        }
    };
};
function go(route) {
    if (location.hash === '#' + route)
        render();
    else
        location.hash = route;
}
// HU-018 | Advertir antes de procesar datos sensibles.
function start() {
    stopVoice();
    if (!entry.value.trim())
        return;
    if (sensitive(entry.value)) {
        popup('<h2>Protege tus datos</h2><p>Nunca ingreses tus claves aquí. Retira el número privado y vuelve a analizar.</p>');
        return;
    }
    message = entry.value.trim();
    go('revisando');
}
$('#analyze').onclick = start;
function banner(title, sub, style = '') {
    return '<div class="banner ' + style + '"><h1>' + title + '</h1><p>' + sub + '</p></div>';
}
function page(title, sub, body, style = '') {
    view.innerHTML = banner(title, sub, style) + '<div class="panel">' + body + '</div>';
}
function back() {
    return '<div class="actions">' + link(result ? 'resultado' : 'inicio', result ? 'Volver al resultado' : 'Volver al inicio', 'outline') + '</div>';
}
const privacy = 'Este análisis no confirma que el mensaje sea auténtico. Si te pide pagar o compartir datos, verifica por el canal oficial.';
function render() {
    const route = decodeURI(location.hash.slice(1)) || 'inicio';
    clearTimeout(timer);
    window.speechSynthesis?.cancel();
    stopVoice();
    const home = ['inicio', 'verificador'].includes(route);
    if (home && previous === 'resultado' && !editingResult)
        reset();
    editingResult = false;
    previous = route;
    $('#home').hidden = !home;
    view.hidden = home;
    if (home) {
        view.replaceChildren();
        if (route === 'verificador')
            requestAnimationFrame(() => entry.focus());
        else
            scrollTo(0, 0);
        return;
    }
    $('#main').focus({
        preventScroll: true
    });
    scrollTo(0, 0);
    if (guides[route]) {
        page(...[guides[route][0], guides[route][1], guides[route][2] + back()]);
        return;
    }
    // HU-005, HU-019, HU-033 | Mostrar progreso, gestionar desconexión y preparar la alerta.
    if (route === 'revisando') {
        if (!message) {
            go('inicio');
            return;
        }
        page('Revisando tu mensaje', 'Estamos buscando señales en el contenido.', '<progress aria-label="Revisión en curso"></progress>');
        timer = setTimeout(() => {
            if (!navigator.onLine) {
                go('conexion');
                return;
            }
            result = analyze(message, mode);
            feedback = null;
            alertTime = eligibleAlert(prefs, result.kind) ? new Date().toLocaleTimeString('es-PE', {
                hour: '2-digit', minute: '2-digit'
            }) : '';
            location.replace('#resultado');
        }, 650);
        return;
    }
    if (route === 'conexion') {
        page('Parece que te quedaste sin señal', 'Tu texto sigue en el formulario.', link('revisando', 'Volver a intentar')
            + ' '
            + link('verificador', 'Volver al texto', 'outline'));
        return;
    }
    // HU-006 a HU-009, HU-014, HU-023, HU-027, HU-029, HU-040 | Presentar resultados y acciones de ayuda.
    if (route === 'resultado') {
        if (!result) {
            go('inicio');
            return;
        }
        const { kind, title, signals, receipt } = result;
        const why = signals[0]?.detail || (kind === 'short' ? 'Pega el mensaje completo o describe qué te pidieron.' : 'El texto contiene información suficiente y las reglas locales no reconocieron señales.');
        const urgent = kind === 'danger' ? '<ol><li>Haz una pausa.</li><li>Guarda tus claves y códigos para ti.</li><li>Consulta con alguien de confianza.</li></ol><div class="actions">'
            + link('llamar', 'Llamar a mi contacto de confianza', 'primary')
            + link('incidente', 'Ya hice clic o di datos')
            + ("</div>"
            + "<details>"
            + "<summary>¿No contesta?</summary>"
            + "<p>Evita responder, abrir el enlace o dar códigos. Comunícate con la entidad desde su aplicación oficial.</p>"
            + "</details>") : '';
        page(esc(title), esc(why), urgent
            + '<p>'
            + privacy
            + '</p>'
            + (receipt ? '<p><b>Antes de entregar, verifica el abono en tu propia aplicación bancaria.</b></p>' : '')
            + (signals.length ? '<details><summary>Señales detectadas</summary>'
            + signals.map(s => '<h3>'
            + esc(s.title)
            + '</h3><p>'
            + esc(s.detail)
            + '</p>').join('')
            + '</details>' : '')
            + '<p>Hiciste bien en consultar antes de actuar.</p><div class="actions">'
            + (kind === 'short' ? link('verificador', 'Agregar detalles') : '')
            + button('audio', '◖ Escuchar veredicto')
            + link('compartir', 'Compartir con mi contacto de confianza')
            + '</div>'
            + (alertTime ? '<aside class="notice"><b>Vista previa de alerta familiar</b><p>'
            + esc(signals[0].title)
            + ' · '
            + esc(alertTime)
            + ' · '
            + esc(prefs.to)
            + '. Puedes compartir el aviso desde tu dispositivo.</p>'
            + button('sendAlert', 'Compartir aviso')
            + '</aside>' : '')
            + '<div id="rating"></div><div class="sticky">'
            + button('again', 'Analizar otro mensaje')
            + '</div>', kind === 'danger' ? 'danger' : kind === 'none' ? '' : 'caution');
        $('#again').onclick = () => {
            reset();
            go('verificador');
        };
        $('#audio').onclick = () => {
            const synth = window.speechSynthesis;
            if (!synth) {
                popup('<p>Este navegador no ofrece lectura en voz alta.</p>');
                return;
            }
            if (synth.speaking) {
                synth.cancel();
                $('#audio').textContent = 'Escuchar veredicto';
                return;
            }
            const u = new SpeechSynthesisUtterance(title + '. ' + why + '. ' + privacy);
            u.lang = 'es-PE';
            u.onend = () => {
                if ($('#audio'))
                    $('#audio').textContent = 'Escuchar veredicto';
            };
            synth.speak(u);
            $('#audio').textContent = 'Detener lectura';
        };
        if ($('#sendAlert'))
            $('#sendAlert').onclick = () => shareText(signals[0].title + ' · ' + alertTime);
        if (kind === 'short') {
            view.querySelector('a[href="#verificador"]').onclick = () => {
                editingResult = true;
            };
        }
        rating();
        return;
    }
    // HU-037, HU-041 | Seleccionar datos expuestos y acceder a recomendaciones.
    if (route === 'incidente') {
        page('Selecciona los datos que compartiste', 'Marca todo lo que corresponda.', Object.entries(guidance).map(([k, [name]]) => '<label class="check"><input type="checkbox" value="'
            + k
            + '" '
            + (selected.has(k) ? 'checked' : '')
            + '>'
            + name
            + '</label>').join('')
            + '<div class="actions">'
            + button('advice', 'Ver recomendaciones')
            + link(result ? 'resultado' : 'ayuda', 'Volver', 'outline')
            + '</div>');
        const proceed = $('#advice');
        proceed.disabled = !selected.size;
        view.querySelectorAll('input').forEach(x => x.onchange = () => {
            if (x.checked)
                selected.add(x.value);
            else
                selected.delete(x.value);
            proceed.disabled = !selected.size;
        });
        proceed.onclick = () => go('recomendaciones');
        return;
    }
    if (route === 'recomendaciones') {
        if (!selected.size) {
            go('incidente');
            return;
        }
        page('Qué hacer según los datos compartidos', 'Puedes ir paso a paso.', Array.from(selected, k => '<h3>'
            + guidance[k][0]
            + '</h3><p>'
            + guidance[k][1]
            + '</p>').join('')
            + link('incidente', 'Cambiar selección')
            + ' '
            + link('cuidador', 'Guía para el cuidador')
            + back());
        return;
    }
    if (route === 'texto') {
        page('Texto más grande', 'Elige el tamaño que te resulte cómodo.', '<label for="size">Tamaño de lectura</label><select id="size"><option value="normal">Normal</option><option value="large">Grande</option></select>'
            + button('apply', 'Aplicar y volver al inicio'));
        $('#size').value = large ? 'large' : 'normal';
        $('#apply').onclick = () => {
            large = $('#size').value === 'large';
            save('large', large);
            resize();
            go('inicio');
        };
        return;
    }
    // HU-026, HU-030 | Guardar, editar y eliminar el contacto.
    if (route === 'contacto') {
        page('Tu contacto de confianza', 'Elige a alguien a quien puedas pedir ayuda.', '<form id="contactForm"><label>Nombre<input id="person" required maxlength="60" value="'
            + esc(contact?.name)
            + '"></label><label>Teléfono<input id="phone" type="tel" required inputmode="tel" placeholder="999 123 456" value="'
            + esc(contact?.phone)
            + '"></label><button class="primary">Guardar contacto</button></form><p id="saved" role="status"></p>'
            + (contact ? button('remove', 'Eliminar contacto') : '')
            + back());
        $('#contactForm').onsubmit = e => {
            e.preventDefault();
            const name = $('#person').value.trim(), phone = $('#phone').value.replace(/[\s()-]/g, '');
            if (!name || !/^\+?\d{7,15}$/.test(phone)) {
                $('#saved').textContent = 'Ingresa el nombre y un teléfono válido de 7 a 15 dígitos.';
                return;
            }
            contact = {
                name, phone
            };
            save('contact', contact);
            render();
            $('#saved').textContent = 'Contacto guardado: ' + name;
        };
        if ($('#remove'))
            $('#remove').onclick = () => {
                popup('<h2>¿Eliminar el contacto?</h2>' + button('yesRemove', 'Sí, eliminar'));
                $('#yesRemove').onclick = () => {
                    contact = null;
                    save('contact', null);
                    dialog.close();
                    render();
                    $('#saved').textContent = 'Contacto eliminado.';
                };
            };
        return;
    }
    // HU-025 | Abrir el marcador con el contacto de confianza.
    if (route === 'llamar') {
        page('Llamar a mi contacto', contact ? 'Tu dispositivo abrirá el marcador.' : 'Primero guarda el nombre y teléfono de alguien de confianza.', (contact ? '<a class="action" href="tel:'
            + esc(contact.phone)
            + '">Llamar a '
            + esc(contact.name)
            + '</a>' : link('contacto', 'Configurar contacto'))
            + ' '
            + link('ayuda', '¿No contesta?')
            + back());
        return;
    }
    // HU-028 | Revisar el mensaje antes de compartirlo.
    if (route === 'compartir') {
        if (!result) {
            go('inicio');
            return;
        }
        page('Revisa antes de compartir', 'Quita cualquier dato personal y elige a quién se lo enviarás.', '<label for="shareBody">Texto que vas a compartir</label><textarea id="shareBody"></textarea>'
            + button('send', 'Elegir cómo compartir')
            + back());
        $('#shareBody').value = result.title + '\n' + message;
        $('#send').onclick = () => shareText($('#shareBody').value);
        return;
    }
    // HU-031 a HU-036 | Gestionar consentimiento, preferencias y vista previa de alertas.
    if (route === 'alertas') {
        page('Alertas para tu familiar', 'Puedes configurar una vista previa en esta pestaña.', '<form id="alerts"><label>Teléfono o correo de tu familiar<input id="to" required value="'
            + esc(prefs?.to)
            + ("\">"
            + "</label>"
            + "<label>Nivel de alerta<select id=\"level\">"
            + "<option value=\"danger\">Solo peligro</option>"
            + "<option value=\"all\">Todos los resultados con señales de riesgo</option>"
            + "</select>"
            + "</label>"
            + "<p>El aviso incluye el tipo de riesgo y la hora. Tú eliges si compartirlo con el familiar indicado. La página no envía avisos automáticos.</p>"
            + "<label class=\"check\">"
            + "<input id=\"consent\" type=\"checkbox\" required>Autorizo mostrar el aviso para este familiar.</label>"
            + "<button>Guardar y activar</button>"
            + "</form>")
            + button('disable', 'Desactivar alertas')
            + '<p id="alertStatus" role="status"></p>'
            + back());
        $('#level').value = prefs?.level || 'danger';
        $('#consent').checked = !!prefs?.enabled;
        $('#alertStatus').textContent = prefs?.enabled ? 'Alertas activadas.' : 'Alertas desactivadas.';
        $('#alerts').onsubmit = e => {
            e.preventDefault();
            const to = $('#to').value.trim();
            if (!/^\+?[\d\s()-]{7,20}$/.test(to) && !/^\S+@[^\s@]+\.\S+$/.test(to)) {
                $('#alertStatus').textContent = 'Revisa el teléfono o correo.';
                return;
            }
            prefs = {
                to, enabled: true, consent: true, level: $('#level').value
            };
            save('alerts', prefs);
            $('#alertStatus').textContent = 'Preferencia guardada. Se aplicará al siguiente análisis.';
        };
        $('#disable').onclick = () => {
            prefs = null;
            alertTime = '';
            save('alerts', null);
            render();
        };
        return;
    }
    if (['cuenta', 'registro'].includes(route)) {
        accountView(route === 'registro');
        return;
    }
    go('inicio');
}
// HU-048 | Recoger la valoración del resultado.
function rating() {
    const box = $('#rating');
    if (feedback) {
        box.textContent = 'Gracias por valorar este resultado.';
        return;
    }
    box.innerHTML = '<h3>¿Te ayudó este resultado?</h3><div class="actions">' + button('good', 'Sí') + button('bad', 'No') + '</div>';
    $('#good').onclick = () => {
        feedback = 'sí';
        rating();
    };
    $('#bad').onclick = () => {
        box.innerHTML = '<label>¿Qué podríamos mejorar? (opcional)<textarea maxlength="300"></textarea></label>' + button('submitRating', 'Guardar valoración');
        $('#submitRating').onclick = () => {
            feedback = {
                useful: false, comment: box.querySelector('textarea').value
            };
            rating();
        };
    };
}
async function shareText(text) {
    if (navigator.share) {
        try {
            await navigator.share({
                text
            });
            return;
        }
        catch (e) {
            if (e.name === 'AbortError')
                return;
        }
    }
    try {
        await navigator.clipboard.writeText(text);
        popup('<p>Texto copiado. Puedes pegarlo en la conversación con tu contacto.</p>');
    }
    catch {
        popup('<label>Copia el texto para compartirlo<textarea id="manual"></textarea></label>');
        $('#manual').value = text;
        $('#manual').select();
    }
}
function accountView(reg) {
    if (profile) {
        page('Tu sesión local', 'Estás usando un perfil temporal en esta pestaña.', button('logout', 'Cerrar sesión') + back());
        $('#logout').onclick = () => {
            profile = null;
            $('#accountLink').textContent = 'Iniciar sesión';
            go('inicio');
        };
        return;
    }
    page(reg ? 'Crear una cuenta de práctica' : 'Iniciar sesión', 'Acceso opcional de práctica. Usa datos ficticios. La cuenta se borra al recargar.', ("<form id=\"auth\">"
        + "<label>Correo de práctica<input type=\"email\" required id=\"email\" autocomplete=\"off\">"
        + "</label>"
        + "<label>Contraseña de práctica<input type=\"password\" id=\"pass\" minlength=\"8\" required autocomplete=\"off\">"
        + "</label>"
        + "<button>")
        + (reg ? 'Crear cuenta' : 'Ingresar')
        + '</button></form><p role="status" id="authStatus"></p>'
        + link(reg ? 'cuenta' : 'registro', reg ? 'Ya tengo cuenta' : 'Registrarme')
        + back());
    $('#auth').onsubmit = async (e) => {
        e.preventDefault();
        const email = $('#email').value.trim().toLowerCase();
        if (!crypto.subtle) {
            $('#authStatus').textContent = 'Este acceso de práctica necesita HTTPS o localhost.';
            return;
        }
        const key = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode($('#pass').value)))).join(',');
        if (reg && account) {
            $('#authStatus').textContent = 'Esta pestaña ya tiene un perfil. Inicia sesión.';
            return;
        }
        if (reg)
            account = {
                email, key
            };
        if (account?.email !== email || account.key !== key) {
            $('#authStatus').textContent = 'Revisa tus datos o crea una cuenta de práctica.';
            return;
        }
        profile = email;
        $('#accountLink').textContent = 'Mi perfil';
        go('inicio');
    };
}
window.addEventListener('hashchange', render);
window.addEventListener('offline', () => {
    if (previous === 'revisando')
        go('conexion');
});
window.addEventListener('pageshow', e => {
    if (e.persisted) {
        reset();
        go('inicio');
    }
});
setText('');
render();
