// HU-037, HU-041 | Recomendaciones según los datos expuestos.
const guidance = {
    nombre: ['Nombre', 'Desconfía de mensajes posteriores que usen tu nombre para ganar confianza.'],
    tarjeta: ['Últimos dígitos de tarjeta', 'Revisa tus movimientos desde la aplicación de tu banco.'],
    sms: ['Código por SMS', 'Comunícate con la entidad que emitió el código desde su canal oficial.'],
    clave: ['Contraseña', 'Cambia la contraseña desde la aplicación o el sitio oficial.'],
    enlace: ['Abrí un enlace', 'Cierra la página y revisa si se descargó algún archivo.']
};
// HU-038 a HU-040, HU-042 a HU-045, HU-047 | Guías y explicación de privacidad.
const guides = {
    pasos: ['3 pasos antes de actuar', 'Antes de responder a un mensaje que te hace dudar.', '<ol><li>Haz una pausa.</li><li>Guarda tus códigos y claves para ti.</li><li>Confirma el pedido por un canal que ya conoces.</li></ol>'],
    aprender: ['Aprende a reconocer señales', 'Practica con situaciones que podrían llegarte por mensaje.', ("<h3>Estafas frecuentes</h3>"
        + "<dl>"
        + "<dt>Un supuesto banco</dt>"
        + "<dd>«Envíame tu código o bloqueo tu cuenta». La amenaza busca que entregues una clave.</dd>"
        + "<dt>Un paquete retenido</dt>"
        + "<dd>«Paga para liberar tu envío». Comprueba tu pedido en el sitio oficial.</dd>"
        + "<dt>Un supuesto familiar</dt>"
        + "<dd>«Mamá, perdí mi celular. Hazme un Yape». Llama al número que ya tenías guardado.</dd>"
        + "</dl>"
        + "<h3>¿Qué señales importan?</h3>"
        + "<p>Un logo y el nombre correcto de un banco se pueden copiar. Presta atención a la urgencia, los pedidos de códigos y los enlaces inesperados.</p>"
        + "<a class=\"action\" href=\"#pagos\">Compras, ventas y pagos</a>")],
    pagos: ['Compras, ventas y pagos', 'Puedes seguir atendiendo a tus clientes mientras compruebas un pago.', ("<ol>"
        + "<li>Antes de entregar el producto, verifica el abono en tu propia aplicación bancaria. Una captura puede alterarse.</li>"
        + "<li>Para cobrar, evita los enlaces de «pago seguro» que te piden una clave.</li>"
        + "<li>Desconfía de ofertas de trabajo que exijan un depósito para empezar.</li>"
        + "</ol>")],
    ayuda: ['¿En qué necesitas ayuda?', 'Revisar lo ocurrido es un buen primer paso.', ("<div class=\"stack\">"
        + "<a class=\"action\" href=\"#incidente\">Ya hice clic o di datos</a>"
        + "<a class=\"action\" href=\"#cuidador\">Guía para el cuidador</a>"
        + "<a class=\"action\" href=\"#reporte\">Cómo reportar un intento</a>"
        + "<a class=\"action\" href=\"#pasos\">3 pasos antes de actuar</a>"
        + "</div>")],
    cuidador: ['Guía para el cuidador', 'Acompaña a la persona y pregúntale qué compartió.', ("<ol>"
        + "<li>Ayúdala a abrir la aplicación oficial de su banco.</li>"
        + "<li>Si compartió datos de tarjeta, ayúdala a bloquearla desde los controles del banco.</li>"
        + "<li>Comuníquense con el banco por un canal oficial.</li>"
        + "<li>Guarden una captura del mensaje como evidencia.</li>"
        + "</ol>"
        + "<a class=\"action\" href=\"#reporte\">Cómo reportar</a>")],
    reporte: ['Cómo reportar un intento', 'Puedes reportarlo aunque no hayas perdido dinero.', ("<ol>"
        + "<li>Guarda el mensaje, número del remitente, enlace como texto y una captura.</li>"
        + "<li>Usa la opción de reportar de la aplicación donde llegó el mensaje.</li>"
        + "<li>Avisa a la entidad suplantada por su canal oficial.</li>"
        + "<li>Si hubo pérdida, contacta a tu banco y consulta el canal oficial de denuncias de la Policía Nacional del Perú.</li>"
        + "</ol>")],
    privacidad: ['Cómo se usan tus datos', 'El verificador busca patrones en el texto dentro de tu navegador.', ("<p>El análisis usa reglas locales. Puede pasar por alto engaños. Para confirmar un mensaje, consulta con la entidad por su canal oficial.</p>"
        + "<p>El mensaje y el resultado se mantienen en memoria hasta que recargues, cierres o empieces otro análisis. El contacto y las preferencias permanecen en esta pestaña. Puedes borrarlos.</p>"
        + "<p>Al dictar, se descarga un modelo y el audio se transcribe en tu dispositivo. Puedes escribir en su lugar. Al compartir, revisas primero el contenido y eliges si abrir otra aplicación. Las alertas familiares se muestran aquí como vista previa.</p>")]
};
