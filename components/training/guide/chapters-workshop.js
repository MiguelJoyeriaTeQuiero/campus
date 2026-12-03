export const workshopChapters = [
  {
    id: "limpieza",
    title: "Limpieza de joyas",
    summary: "Elige cómo limpiar una pieza según el metal, las piedras y el acabado.",
    tag: "Cuidado de la pieza",
    photo: "/fotos/taller-joyero.webp",
    topics: [
      {
        id: "limpieza-materiales",
        title: "Qué usar para limpiar y dar brillo",
        pages: "65–66",
        lead: "Antes de empezar, distingue qué necesita la pieza. Quitar suciedad y dar el brillo final son dos momentos distintos.",
        steps: [
          "El jabón ayuda a retirar suciedad superficial. El cepillo pequeño llega a los huecos y el de cerda sintética permite una limpieza suave.",
          "La grata tiene cerdas metálicas y es abrasiva. Resérvala para piezas y acabados que la admitan.",
          "El algodón mágico Aladdín y la gamuza sirven para abrillantar. La gamuza también se usa para el acabado final."
        ],
        tip: "Para los productos de limpieza con riesgo de salpicaduras, la guía exige gafas de protección. El ácido se utiliza con el protocolo y la protección correspondientes.",
        keywords: "grata cerda gamuza algodón Aladdín jabón pátina EPI gafas"
      },
      {
        id: "limpieza-ocasion",
        title: "Cómo elegir el método según la joya",
        pages: "67–68",
        lead: "Comprueba si la pieza es nueva o de ocasión, si lleva piedras y si tiene baño o rodio.",
        steps: [
          "En piezas nuevas de oro o plata, empieza con algodón o paño.",
          "En piezas de ocasión con piedras, la guía indica cepillo de cerda. Para las que no tienen piedras, contempla la grata si el acabado y el grosor lo permiten.",
          "Para una joya rodinada o bañada en oro, usa gamuza. Si queda suciedad, usa agua y jabón neutro. Estas piezas deben quedar fuera del baño de ácido."
        ],
        keywords: "oro amarillo rosa oro blanco plata nueva piedra rodio rodinado baño dorado",
        case: {
          question: "Te entregan una pulsera de plata rodinada con poca suciedad. ¿Con qué empiezas?",
          options: ["Con un cepillo de grata.", "Con una gamuza.", "Con un baño de ácido."],
          correct: 1,
          why: "El rodio es el acabado que debes proteger. Empieza por la gamuza y, si persiste la suciedad, usa agua y jabón neutro."
        }
      },
      {
        id: "limpieza-acabados",
        title: "Qué acabados necesitan más cuidado",
        pages: "67–68",
        lead: "Mira el grosor y la superficie antes de apoyar el cepillo.",
        steps: [
          "Una joya plana o fina puede deformarse al presionar. Evita la grata también en superficies lisas o brillantes, porque se pueden rayar.",
          "El ácido y el calor del secador pueden dañar los esmaltes y los plásticos. Mantén estas piezas alejadas de ambos.",
          "Protege las joyas con diamantes de golpes y caídas durante toda la limpieza."
        ],
        keywords: "desperfecto rayas esmalte plástico diamantes fina plana brillante secador"
      }
    ]
  },
  {
    id: "metales",
    title: "Detección del metal",
    summary: "Lee los sellos, interpreta los primeros indicios y reconoce cuándo hace falta otra comprobación.",
    tag: "Identificación",
    photo: "/fotos/mesa-taller.webp",
    topics: [
      {
        id: "metal-primeras-pistas",
        title: "Qué mirar antes de hacer una prueba",
        pages: "69–70, 74",
        lead: "Empieza con lo que puedes observar sin alterar la joya.",
        steps: [
          "Mira el color, el brillo y las zonas de desgaste. Sopesa la pieza en relación con su tamaño y ten en cuenta los posibles recubrimientos.",
          "Acerca el imán y observa si reacciona alguna parte. Una reacción merece revisión.",
          "Busca un sello de pureza, por ejemplo 750, 585 o 925. Relaciónalo con el resto de indicios antes de dar una valoración."
        ],
        tip: "Un sello orienta. Para confirmar el metal hace falta completar las comprobaciones del procedimiento.",
        keywords: "imán magnético sello contraste peso desgaste color brillo tasación"
      },
      {
        id: "metal-oro-quilates",
        title: "Qué significan 750, 585, 375 y 333",
        pages: "72",
        lead: "Los quilates expresan cuántas de 24 partes son oro puro. Las milésimas expresan la proporción sobre 1.000.",
        steps: [
          "24 K equivalen a 1.000 milésimas. En una pieza de 18 K, la marca 750 indica 750 partes de oro por cada 1.000.",
          "14 K corresponden a la marca 585. Para 9 K, la referencia es 375.",
          "8 K corresponden a 333 milésimas. Para comprar una pieza de 8 K, la guía exige que lleve el sello oficial de pureza."
        ],
        keywords: "kilates quilataje milésimas oro ley sello 24K 18K 14K 9K 8K 750 585 375 333",
        case: {
          question: "Una clienta señala el número 750 en un anillo. ¿Cómo se lo explicas?",
          options: ["Indica 750 partes de oro por cada 1.000, equivalentes a 18 K.", "Indica 750 partes de plata por cada 1.000.", "Indica el peso del anillo en miligramos."],
          correct: 0,
          why: "750 milésimas equivalen a 18 de 24 partes de oro. La marca da una pista de pureza que se contrasta durante la valoración."
        }
      },
      {
        id: "metal-plata-platino",
        title: "Cómo leer la ley de la plata y el platino",
        pages: "73–74",
        lead: "La ley expresa qué proporción del peso de una aleación corresponde al metal precioso.",
        steps: [
          "La plata 925 contiene 925 partes de plata por cada 1.000. Suele alearse con cobre para ganar dureza.",
          "La referencia de platino que recoge la guía es 950 milésimas, es decir, 950 partes de platino por cada 1.000.",
          "Para distinguir una pieza blanca, observa también el acabado y el desgaste. Un baño de rodio puede cambiar su aspecto."
        ],
        keywords: "plata esterlina 925 950 platino primera ley aleación cobre"
      },
      {
        id: "metal-piedra-de-toque",
        title: "De la piedra de toque a la comprobación técnica",
        pages: "70–71, 75–76",
        lead: "Tras la inspección, el procedimiento distingue la huella en la piedra y la muesca que queda en la pieza.",
        steps: [
          "Observa la tonalidad y la consistencia de la raya. Revisa el color interior de la muesca para detectar indicios de baño o chapado.",
          "La guía recoge por separado la interpretación de las pruebas de oro y plata con sus reactivos. Contrasta los resultados con el protocolo de la página 76.",
          "La lima queda como último recurso cuando persisten las dudas. Explica que puede quedar una marca, pide el consentimiento de la persona y elige una zona discreta."
        ],
        tip: "Si necesitas reforzar el método, contacta con oficina antes de continuar la valoración.",
        keywords: "raya muesca piedra de toque ácido lima limar chapado reactivo consentimiento"
      },
      {
        id: "metal-entrega-y-derivacion",
        title: "Cómo acompañar a la persona en la valoración",
        pages: "70–71",
        lead: "Aunque una pieza esté deteriorada, sigue siendo una joya que alguien te ha confiado.",
        steps: [
          "Deposita cada pieza con cuidado. Si la persona va a guardarla, puedes ofrecerle un sobre.",
          "Si la comprobación descarta oro y plata, explica el resultado con tacto. Si acepta la tasación y el precio, continúa con el proceso de compra.",
          "Para monedas y lingotes, deriva a una tienda con densímetro. La guía recoge Cupido, San Isidro, La Laguna y Villalba."
        ],
        keywords: "tasar monedas lingotes densímetro derivar tienda Cupido San Isidro La Laguna Villalba"
      }
    ]
  },
  {
    id: "herramientas",
    title: "Herramientas de taller",
    summary: "Encuentra el útil de tienda por su función y distingue qué trabajos se derivan al taller central.",
    tag: "Taller de tienda",
    photo: "/fotos/taller-joyero.webp",
    topics: [
      {
        id: "herramientas-tallas",
        title: "Lastra, anillero y galga",
        pages: "77–78",
        lead: "Para escoger un medidor, identifica primero qué tienes delante.",
        steps: [
          "Si tienes el anillo, la lastra te permite medir su talla.",
          "Si necesitas la talla del dedo, usa el anillero.",
          "Para medir un brillante, usa la galga de diamantes. La lámina de la página 78 muestra los tres útiles y la lima."
        ],
        tip: "La tienda resuelve pequeños ajustes. Los trabajos técnicos o complejos corresponden al taller especializado.",
        keywords: "medida talla dedo sortija anillero lastra galga brillantes lima",
        case: {
          question: "Una persona te trae un anillo que le queda bien y quiere saber la talla de ese anillo. ¿Qué eliges?",
          options: ["El anillero.", "La galga de diamantes.", "La lastra."],
          correct: 2,
          why: "La lastra mide el anillo que ya tienes en la mano. El anillero mide el dedo y la galga se utiliza para los brillantes."
        }
      },
      {
        id: "herramientas-maquinaria",
        title: "Qué máquina reconocer en la tienda",
        pages: "77–79",
        lead: "En la lámina del taller puedes reconocer las máquinas por la tarea a la que se destinan.",
        steps: [
          "Identificación. El densímetro ayuda a comprobar el quilataje. El tester de diamantes se apoya con suavidad, sin ejercer fuerza.",
          "Ajuste y personalización. El agrandador se utiliza con anillos y la máquina de grabar permite marcar alianzas.",
          "Limpieza y acabado. Identifica el equipo de ultrasonidos y la pulidora. La guía reserva la pulidora para anillos y excluye las cadenas."
        ],
        keywords: "densímetro tester diamante ultrasonido agrandador grabadora grabación alianzas pulidora"
      }
    ]
  },
  {
    id: "basicos-joyeria",
    title: "Básicos imprescindibles en tienda",
    summary: "Reconoce los cierres de pendientes, pulseras y collares, y pon nombre a los tipos de cadena.",
    tag: "Piezas y cierres",
    photo: "/fotos/joya-oro.webp",
    topics: [
      {
        id: "basicos-reasas-mosquetones",
        title: "Reasas y mosquetones",
        pages: "80–82",
        lead: "Son cierres habituales de collares y pulseras. Observa tanto el cuerpo del cierre como sus puntos de unión.",
        steps: [
          "En la familia de las reasas encontrarás la sencilla y las marineras con casquillos o con anillas.",
          "El mosquetón se reconoce por el pestillo accionado por un resorte. Compara los modelos langosta o cuadrado, de uñeta y de pera.",
          "Para reloj de bolsillo, la guía muestra también el mosquetón giratorio."
        ],
        keywords: "reasa marinera casquillo mosquetón uñeta pera langosta cuadrado giratorio grillete"
      },
      {
        id: "basicos-anillas-y-seguridad",
        title: "Anillas, terminales y cadenas de seguridad",
        pages: "83–84, 90",
        lead: "Mira en qué punto conecta cada componente con el resto de la joya.",
        steps: [
          "La anilla o argolla recibe el mosquetón o la reasa para cerrar la cadena. La página 90 ilustra la anilla sencilla, la doble y el terminal.",
          "La cadena de seguridad aporta una sujeción adicional a pulseras o collares. El alargador permite ajustar la longitud.",
          "En la página 83 puedes comparar un cierre de presión, uno de cajón de ocho y la leontina, que se usa con un reloj de bolsillo."
        ],
        keywords: "argolla anilla doble terminal cadena seguridad alargador leontina reloj bolsillo cierre cajón ocho"
      },
      {
        id: "basicos-llaveros",
        title: "Cómo distinguir los tres modelos de llavero",
        pages: "85",
        lead: "Empieza por la forma de la pieza a la que se sujetan las llaves.",
        steps: [
          "El modelo espiral se identifica por su aro de espiras.",
          "En las liras con cadena, fíjate en el contorno. La guía ilustra una redonda y otra cuadrada."
        ],
        keywords: "llavero espiral lira redonda cuadrada con cadena"
      },
      {
        id: "basicos-catalan-y-omega",
        title: "Cómo distinguir un cierre catalán de un omega",
        pages: "86–87",
        lead: "Dale la vuelta al pendiente y observa qué parte queda detrás del lóbulo.",
        steps: [
          "En un catalán, una pequeña palanca articulada con un orificio encaja en el perno. También existe una variante para argolla o criolla.",
          "El omega se reconoce por una pala hueca basculante que presiona el lóbulo. La guía ilustra las variantes con clip y con pasador.",
          "Si un catalán se afloja, corresponde al joyero ajustarlo. En el omega importa que la presión de la pala resulte cómoda."
        ],
        keywords: "catalán omega pendiente palanca perno criolla argolla pala hueca clip pasador",
        case: {
          question: "En la parte trasera del pendiente ves una pala hueca que bascula y presiona el lóbulo. ¿Qué cierre estás viendo?",
          options: ["Un omega.", "Una mariposa.", "Una reasa marinera."],
          correct: 0,
          why: "La pala basculante es el rasgo del omega. El catalán tiene una palanca con orificio que encaja en el perno."
        }
      },
      {
        id: "basicos-presion-y-gancho",
        title: "Mariposa, rosca, gancho y ballestilla",
        pages: "88–89",
        lead: "Busca el mecanismo que mantiene el pendiente en su sitio.",
        steps: [
          "La mariposa encaja a presión en el surco del perno. La página 88 muestra pendientes y dormilonas de presión y de rosca.",
          "La ballestilla tiene un perno curvo que se ajusta a una palanca articulada. Se utiliza especialmente en pendientes que cuelgan.",
          "Para comparar siluetas, la página 89 reúne el gancho o hippie, el hippie romano y el cierre de aro Congo o africano."
        ],
        keywords: "mariposa presión dormilona rosca ballestilla ballestina gancho hippie romano Congo africano"
      },
      {
        id: "basicos-tipos-de-cadena",
        title: "Cómo reconocer los tipos de cadena",
        pages: "91–93",
        lead: "Sigue varios eslabones con la vista. Así se aprecia el dibujo que repite la cadena.",
        steps: [
          "El cordón recuerda a una cuerda retorcida. En la Singapur se retuercen eslabones finos y planos, una opción habitual para llevar un colgante.",
          "La página 91 reúne Cartier alternado 3-1-3, Egipcia y Cartier 1-1. En la 92 puedes comparar Inglesa, Bilbao, Bilbao barra y Forzada.",
          "La página 93 muestra Rabo de ratón o cola de topo, también llamada serpiente, junto a Venecia y Barbado o cubano."
        ],
        keywords: "cadena cordón Singapur Singapor Cartier alternado programado Egipcia Inglesa Bilbao barra Forzada Venecia barbado cubano serpiente rabo ratón cola topo"
      }
    ]
  }
];
