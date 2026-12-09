'use strict';

const oracleMotifs = {
  gema: {
    label: "Gema", image: "/materiales/acogida/primera-luz.webp", description: "Una mano alza una gema sobre el mar.",
    verses: [
      ["La primera luz", "Hoy empieza tu historia en Te Quiero. Hay sitio para la forma en que tú miras las cosas."],
      ["El brillo propio", "Lo que a ti te llama la atención puede ser justo el detalle que otra persona necesitaba."],
      ["La talla invisible", "Una pieza cobra forma poco a poco. Date tiempo para aprender el oficio a tu manera."],
      ["Un destello", "Guarda la curiosidad de este primer día. Te acompañará en cada pieza que descubras."]
    ]
  },
  brujula: {
    label: "Brújula", image: "/materiales/acogida/brujula.webp", description: "Una brújula de orfebrería sobre el Atlántico.",
    verses: [
      ["El primer rumbo", "Hoy conocerás nombres y lugares nuevos. Siempre habrá alguien a quien preguntar por el camino."],
      ["Norte compartido", "Deja que el equipo te oriente al principio. Pronto serás tú quien acompañe a alguien más."],
      ["La aguja dorada", "No hace falta conocer todos los caminos para dar el primer paso. El de hoy ya es tuyo."],
      ["Mar adentro", "La mejor pregunta para empezar es la que tienes ahora mismo. Aquí puedes hacerla."]
    ]
  },
  estrella: {
    label: "Estrella", image: "/materiales/acogida/estrella.webp", description: "Una estrella de orfebrería bajo un cielo de constelaciones.",
    verses: [
      ["La estrella cercana", "A veces basta un gesto pequeño para alegrar un turno. Hoy el equipo te da la bienvenida."],
      ["Cielo abierto", "Cada persona del equipo ilumina algo distinto. Tenemos ganas de descubrir qué ves tú."],
      ["La constelación", "Los primeros nombres que aprendas hoy son el comienzo de tu propia constelación en Te Quiero."],
      ["Antes del alba", "Piensa en algo que te gustaría aprender. Cuéntaselo a alguien del equipo antes de que termine el día."]
    ]
  },
  faro: {
    label: "Faro", image: "/materiales/acogida/faro.webp", description: "Un faro ilumina la costa desde una punta de roca.",
    verses: [
      ["Luz de costa", "Acuérdate de la primera persona que te hizo sitio hoy. Algún día serás tú esa luz para alguien que acaba de llegar."],
      ["La señal", "Si un día te pierdes entre tantos nombres nuevos, empieza por uno. Una cara conocida cambia el turno entero."],
      ["Puerto a la vista", "Ojalá encuentres aquí ese lugar al que da gusto llegar, incluso una mañana de mucho viento."],
      ["De guardia", "Una luz pequeña alcanza muy lejos. Gracias por los buenos días, la mirada atenta y los gestos que traerás al equipo."]
    ]
  },
  llave: {
    label: "Llave", image: "/materiales/acogida/llave.webp", description: "Una llave antigua de filigrana destaca sobre un fondo de tinta azul.",
    verses: [
      ["La primera puerta", "Hoy ya tienes una historia que antes no tenías: la de tu primer día aquí. Gracias por compartirla con nosotros."],
      ["Llave de taller", "Hay secretos del oficio que se aprenden mirando trabajar a otra persona. Pide que te enseñen uno esta semana."],
      ["La pregunta justa", "«¿Para quién es?» puede abrir una conversación preciosa en el mostrador. Disfruta descubriendo lo que viene después."],
      ["Puerta entreabierta", "Guarda un hueco para lo que aún te da curiosidad. Quizá ahí empiece la parte del oficio que más te guste."]
    ]
  },
  luna: {
    label: "Luna", image: "/materiales/acogida/luna.webp", description: "Una luna creciente de plata se alza sobre el oleaje.",
    verses: [
      ["Cuarto creciente", "También cuenta ese detalle que hoy recuerdas y ayer todavía no sabías. Así empieza a hacerse tuyo un oficio."],
      ["Plata de noche", "Hay piezas que se descubren al mirarlas despacio. Date ese mismo tiempo durante tus primeros días."],
      ["La marea tranquila", "Quizá mañana te acuerdes de un nombre, de una pieza o de una frase del café. Quédate con ese primer recuerdo."],
      ["La cara de la luna", "Cada persona mira la misma joya de una manera distinta. En esta tienda también hay sitio para tu mirada."]
    ]
  },
  sol: {
    label: "Sol", image: "/materiales/acogida/sol.webp", description: "Un broche solar de orfebrería despliega una corona de rayos.",
    verses: [
      ["El primer rayo", "Hay saludos que cambian el día. Ojalá el que has recibido hoy te acompañe hasta tu primer turno."],
      ["Sol de mañana", "Mañana la tienda tendrá una voz más dando los buenos días. Nos alegra que sea la tuya."],
      ["Un poco de oro", "Fíjate en lo que hace sonreír a quien tienes delante. Muchas buenas recomendaciones empiezan justo ahí."],
      ["A plena luz", "Cuenta al equipo qué parte del día te ha hecho ilusión. Es una buena pista de por dónde empezar."]
    ]
  },
  perla: {
    label: "Perla", image: "/materiales/acogida/perla.webp", description: "Una perla reposa dentro de una concha de nácar abierta.",
    verses: [
      ["Capa a capa", "El oficio se aprende en pequeños gestos. Hoy ya tienes el primero. Mañana podrás sumar otro."],
      ["Dentro del nácar", "Pregúntale a alguien por su pieza favorita. A veces la historia más bonita de la tienda está detrás del mostrador."],
      ["La perla escondida", "Ese detalle que solo tú has visto puede ser el que más le importe a quien elige una joya. Compártelo."],
      ["Brillo sereno", "También se puede hacer sentir especial a alguien hablando bajito y escuchando con calma. Encuentra tu manera."]
    ]
  },
  balanza: {
    label: "Balanza", image: "/materiales/acogida/balanza.webp", description: "Una balanza de joyería sostiene dos platillos suspendidos.",
    verses: [
      ["El fiel", "Cuando tengas dos opciones delante, pon en palabras qué te hace dudar. Hablarlo con el equipo suele aclarar el siguiente paso."],
      ["A la par", "Un buen turno se reparte. Hoy puedes pedir una mano y mañana ofrecer la tuya."],
      ["El contrapeso", "Aprender el oficio también es descubrir cuándo detenerse un momento y pedir una segunda mirada."],
      ["En equilibrio", "Hay decisiones que pesan menos cuando se toman en compañía. Recuerda con quién te gustaría consultar la primera."]
    ]
  },
  yunque: {
    label: "Yunque", image: "/materiales/acogida/yunque.webp", description: "Un pequeño yunque de orfebre y un martillo descansan en el banco de trabajo.",
    verses: [
      ["El primer golpe", "Lo que hoy haces despacio puede convertirse en un gesto natural. Quédate con las ganas de volver a probar."],
      ["Manos de oficio", "Pídele a alguien del equipo que te enseñe un gesto que lleva años haciendo. Ahí vive buena parte de lo que vas a aprender."],
      ["El banco de trabajo", "Cada herramienta tiene su sitio. Poco a poco irás encontrando el tuyo entre estas manos y estas historias."],
      ["Metal en forma", "Cuando repitas por primera vez algo que hoy te han enseñado, acuérdate de este comienzo."]
    ]
  },
  rosa: {
    label: "Rosa", image: "/materiales/acogida/rosa.webp", description: "Un broche en forma de rosa abre sus pétalos de esmalte y metal.",
    verses: [
      ["Rosa de esmalte", "Hay regalos que dicen lo que a alguien le cuesta poner en palabras. Hoy empiezas a acompañar esas elecciones."],
      ["Pétalo a pétalo", "Te irás dando a conocer en los pequeños momentos: el café, un cambio de turno, una mano con el escaparate."],
      ["La flor prendida", "Piensa en alguien a quien regalarías este broche. Esa primera historia ya es parte de lo que traes al mostrador."],
      ["Un gesto que queda", "A veces se recuerda tanto a quien ayudó a elegir la joya como a la propia joya. Que puedas hacerlo a tu manera."]
    ]
  },
  ancla: {
    label: "Ancla", image: "/materiales/acogida/ancla.webp", description: "Un ancla asoma entre las olas del Atlántico.",
    verses: [
      ["Buen puerto", "Entre tantas cosas nuevas, guarda el nombre de quien te ha recibido. Ya tienes a quién saludar cuando vuelvas."],
      ["El punto de amarre", "El primer día suele pasar deprisa. Piensa en un momento del que te gustaría acordarte dentro de un año."],
      ["Fondo firme", "Si el mostrador se llena y te entran dudas, busca a quien comparte el turno contigo. Podéis atenderlo paso a paso."],
      ["Echar el ancla", "Un lugar empieza a sentirse propio el día en que alguien te espera. Nos alegra contar contigo."]
    ]
  }
};

module.exports = { oracleMotifs };
