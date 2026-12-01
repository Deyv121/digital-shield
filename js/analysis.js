const banks = {
    bcp: ['viabcp.com'], interbank: ['interbank.pe'], bbva: ['bbva.pe'], scotiabank: ['scotiabank.com.pe']
};
// HU-006 a HU-008, HU-011 a HU-013, HU-016, HU-017, HU-023 | Clasificar señales mediante reglas locales.
function analyze(value, mode = 'msg') {
    const t = value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const signals = [];
    function add(title, detail, high = true) {
        signals.push({
            title, detail, high
        });
    }
    if (/\b(?:urgente|ultimo aviso|de inmediato|bloquearemos|paga hoy|plazo vence)\b/.test(t)
        || /\b(?:paga|pague|transfiere|transfiera|transfieres|deposita|deposite|envia|confirma|verifica)\b.{0,70}\b\d+\s+horas?\b/.test(t))
        add('Intento de presión detectado', 'Las entidades legítimas no te exigen transferencias inmediatas bajo amenaza. Verifica la solicitud por un canal oficial antes de transferir.');
    if (t.split(/[.!?;\n]+/).some(clause => /\b(?:ingres\w*|introduc\w*|escrib\w*|envi\w*|mand\w*|dict\w*|compart\w*|confirm\w*|proporcion\w*|entreg\w*|pidieron|pedia|piden|solicit\w*|dame|dig\w*|valid\w*)\b.{0,65}\b(?:codigo|clave|contrasena|pin|cvv|otp|token|(?:numero|datos) de (?:tu |la |mi )?tarjeta)\b/.test(clause) &&
        !/\b(?:nunca|jamas|no)\s+(?:te\s+)?(?:ingres\w*|introduc\w*|escrib\w*|envi\w*|mand\w*|dict\w*|compart\w*|entreg\w*|pid\w*|solicit\w*)\b/.test(clause)))
        add('Pedido de un dato privado', 'Te piden una clave o código que puede dar acceso a tu cuenta.');
    if (/(?:yape|plin|transf(?:er|ier)|deposit).{0,75}(?:urg|accidente|numero nuevo|familiar)|(?:papa|mama|familiar|hijo|accidente|emergencia).{0,90}(?:yap|plin|deposit|transf(?:er|ier))/.test(t))
        add('Pedido de dinero de un supuesto familiar', 'Llama al número que ya conoces. Una cuenta de WhatsApp puede estar en manos de otra persona.');
    const prize = /\b(?:premios?|sorteos?|ganaste|gane|ganador[ae]?)\b/;
    const prizeFee = /\b(?:deposit\w*|transf(?:er|ier)\w*|pag(?:a|o|ue)\w*|abon\w*|(?:pid\w*|ped\w*|solicit\w*|envi\w*|mand\w*)\b.{0,30}\b(?:dinero|plata|soles))\b/;
    const prizeCondition = /\b(?:para|antes de|a cambio de|solo si|primero|debi\w*|debo|debes|tienes que|tengo que)\b/;
    const prizePayment = t.split(/[.!?;\n]+/).some(clause => prize.test(clause) && prizeFee.test(clause) && prizeCondition.test(clause) &&
        !/\b(?:no|nunca|jamas|sin)\s+(?:debes\s+|tienes que\s+)?(?:pag\w*|deposit\w*|transf\w*|envi\w*|ped\w*|pid\w*)\b/.test(clause));
    if (prizePayment) {
        add('Te piden dinero para ganar o cobrar un premio', 'Verifica el sorteo directamente con el organizador antes de enviar dinero.');
    }
    if (/(?:paquete|envio).{0,70}(?:paga|pago|cobr)/.test(t))
        add('Cobro inesperado', 'Comprueba el pedido directamente con la empresa antes de pagar.');
    if (/\b(?:acceso remoto|anydesk|teamviewer|rustdesk)\b/.test(t) &&
        /\b(?:instal\w*|descarg\w*|activ\w*|pidieron|piden|solicit\w*)\b/.test(t)) {
        add('Solicitud de acceso remoto', 'Verifica la solicitud antes de dar acceso a tu equipo.');
    }
    const payment = /\b(?:deposit\w*|transf(?:er|ier)\w*|pag(?:a|o|ue)\w*|abon\w*|yap\w*|plin)\b/;
    const accountUnlock = /\b(?:(?:desbloque\w*|liber\w*|reactiv\w*|habilit\w*|recuper\w*|verific\w*)\b.{0,55}\b(?:cuenta|tarjeta|banca)|(?:cuenta|tarjeta|banca)\b.{0,55}\b(?:bloquead\w*|suspendid\w*|retenid\w*))\b/;
    const paymentCondition = /\b(?:para|a cambio de|a fin de|a menos que|solo si|si no|hasta que|primero|antes de)\b/;
    if (t.split(/[.!?;\n]+/).some(clause => payment.test(clause) && accountUnlock.test(clause) && paymentCondition.test(clause) &&
        !/\b(?:nunca|jamas|no)\s+(?:debes\s+|te\s+)?(?:deposit\w*|transf(?:er|ier)\w*|pag(?:a|ue)\w*|abon\w*)\b/.test(clause))) {
        add('Te piden pagar para recuperar el acceso', 'Verifica la solicitud con tu banco por un canal oficial antes de depositar o transferir.');
    }
    if (/\b(?:cuenta segura|cuenta de resguardo|cuenta protegida)\b/.test(t) &&
        /\b(?:transf(?:er|ier)\w*|deposit\w*|muev\w*|mov\w*)\b/.test(t)) {
        add('Traslado de dinero a otra cuenta', 'Verifica la solicitud directamente con tu banco antes de transferir.');
    }
    if (/\b(?:premio|sorteo|prestamo|empleo|inversion)\b/.test(t) &&
        /\b(?:pago por adelantado|pago anticipado|comision previa|para liberar|cuota inicial)\b/.test(t)) {
        add('Pago adelantado solicitado', 'Confirma las condiciones por un canal oficial antes de enviar dinero.');
    }
    {
        const hosts = new Map();
        for (const match of t.matchAll(/(?:https?:\/\/|www\.)[^\s<>]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s<>]*)?/g)) {
            if (t[match.index - 1] === "@")
                continue;
            try {
                const url = new URL(/^https?:/i.test(match[0]) ? match[0] : 'https://' + match[0]);
                const host = url.hostname.replace(/\.$/, '');
                const address = host.replaceAll('.', '[.]') + (url.pathname === '/' ? '' : url.pathname.replaceAll('.', '[.]'));
                if (!hosts.has(host)) hosts.set(host, address);
            }
            catch {
            }
        }
        for (const [host, address] of hosts) {
            if (['bit.ly', 't.co', 'tinyurl.com', 'ow.ly', 'cutt.ly'].includes(host))
                add('Destino oculto', 'Las empresas formales suelen mostrar su dirección web. Un enlace acortado puede ocultar el destino. Busca el sitio oficial por tu cuenta. Dirección detectada: ' + address, false);
            for (const [bank, domains] of Object.entries(banks))
                if (t.includes(bank) && !domains.some(d => host === d || host.endsWith('.' + d))) {
                    add('El dominio difiere del banco mencionado', 'Entra desde la aplicación del banco. Dirección detectada: ' + address);
                    break;
                }
        }
        if (mode === "msg" && /(?:soporte|banco|bcp|netflix|sunat|empresa|interbank)/.test(t) && /[\w.+-]+@(?:gmail|hotmail|outlook|yahoo)\./.test(t))
            add('Remitente de correo personal', 'El remitente dice representar a una entidad y usa un correo gratuito. Las empresas formales suelen usar su propio dominio de correo. Confirma el remitente por un canal oficial.');
    }
    const linkOnly = /^(?:https?:\/\/)?[\w-]+(?:\.[\w-]+)+(?:[/?#]\S*)?$/i.test(value.trim());
    const kind = signals.some(s => s.high) ? 'danger' : signals.length ? 'low' : (linkOnly || t.trim().length < 18 || /^llaman y cuelgan[.! ]*$/.test(t.trim())) ? 'short' : 'none';
    return {
        kind, signals, title: {
            danger: '¡Cuidado! Esto es peligroso', low: 'Hay una señal que conviene revisar', short: 'Información insuficiente', none: 'No detectamos señales de riesgo'
        }[kind], receipt: /comprobante|abono|voucher|captura de pago/.test(t)
    };
}
// HU-018 | Detectar posibles datos sensibles.
function sensitive(t) {
    return /\b(?:\d[ -]?){15}\d\b|(?:mi (?:clave|contraseña|código)|cvv|pin)\s*[:=]?\s*\d{3,8}\b/i.test(t);
}
// HU-033 a HU-035 | Determinar si corresponde preparar un aviso.
function eligibleAlert(config, kind) {
    return Boolean(config?.enabled && config.consent && (kind === 'danger' || (kind === 'low' && config.level === 'all')));
}
