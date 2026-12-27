export const TEXTOS = {
  es: {
    region: 'es-CO', quien: 'Videollamada con Sebastián Garzón, fundador de Invent.', dura: (m: number) => `Dura ${m} minutos y no cuesta nada.`, antes: 'Nos vemos el', vacio: 'día que escojas', alas: 'a las',
    trae: 'Sirve para contar qué quieres resolver y saber si podemos hacerlo, en cuánto tiempo y por cuánto.', zona: (z: string) => `Zona horaria: ${z}`, antesSemana: 'Semana anterior', despues: 'Semana siguiente', sinHoras: 'No quedan horas esta semana.',
    nada: 'Ahora no hay horas abiertas. Escríbeme a sebastian@inventagency.co y buscamos una.', cargando: 'Buscando horas libres…', nombre: 'Tu nombre', correo: 'Tu correo', empresa: 'Empresa', tema: '¿Qué quieres resolver?', opcional: 'opcional',
    reservar: 'Reservar esta hora', reservando: 'Reservando…', cambiar: 'Cambiar la hora', listo: 'Quedó reservada.', correoSi: (c: string) => `Te mandé la confirmación a ${c}.`, correoNo: 'Guárdala en tu calendario: la confirmación por correo no salió.', sala: 'Entrar a la videollamada', sinSala: 'Antes de la reunión te mando el enlace.',
    ics: 'Guardar en mi calendario', cancelar: 'Cancelar la reunión', seguro: '¿Seguro que la cancelas?', siCancelar: 'Sí, cancelarla', noCancelar: 'No, dejarla', cancelada: 'Esta reunión está cancelada.', otra: 'Escoger otra hora', tuCita: 'Tu reunión es el',
    errores: { ocupada: 'Esa hora se acaba de ocupar. Escoge otra.', limite: 'Ya tienes dos reuniones reservadas. Cancela una para cambiarla.', datos: 'Revisa tu nombre y tu correo.', 'no-existe': 'No encontré esa reunión. Revisa que el enlace esté completo.', cancelada: 'Esa reunión ya pasó o ya estaba cancelada.', agenda: 'No pude abrir la agenda. Intenta en unos minutos o escríbeme a sebastian@inventagency.co.', muchas: 'Hiciste muchos intentos seguidos. Espera unos minutos.' } as Record<string, string>,
  },
  en: {
    region: 'en-US', quien: 'Video call with Sebastián Garzón, founder of Invent.', dura: (m: number) => `It takes ${m} minutes and it is free.`, antes: 'See you on', vacio: 'the day you pick', alas: 'at',
    trae: 'Tell me what you want to solve. You will leave knowing if we can do it, how long it takes and what it costs.', zona: (z: string) => `Time zone: ${z}`, antesSemana: 'Previous week', despues: 'Next week', sinHoras: 'No times left this week.',
    nada: 'There are no open times right now. Write to sebastian@inventagency.co and we will find one.', cargando: 'Looking for open times…', nombre: 'Your name', correo: 'Your email', empresa: 'Company', tema: 'What do you want to solve?', opcional: 'optional',
    reservar: 'Book this time', reservando: 'Booking…', cambiar: 'Change the time', listo: 'You are booked.', correoSi: (c: string) => `I sent the confirmation to ${c}.`, correoNo: 'Save it to your calendar: the confirmation email did not go out.', sala: 'Join the video call', sinSala: 'I will send you the link before the meeting.',
    ics: 'Save to my calendar', cancelar: 'Cancel the meeting', seguro: 'Cancel this meeting?', siCancelar: 'Yes, cancel it', noCancelar: 'No, keep it', cancelada: 'This meeting is cancelled.', otra: 'Pick another time', tuCita: 'Your meeting is on',
    errores: { ocupada: 'That time was just taken. Pick another one.', limite: 'You already have two meetings booked. Cancel one to change it.', datos: 'Check your name and email.', 'no-existe': 'I could not find that meeting. Check that the link is complete.', cancelada: 'That meeting has passed or was already cancelled.', agenda: 'I could not open the calendar. Try again in a few minutes or write to sebastian@inventagency.co.', muchas: 'Too many tries in a row. Wait a few minutes.' } as Record<string, string>,
  },
}
export type Idioma = keyof typeof TEXTOS
