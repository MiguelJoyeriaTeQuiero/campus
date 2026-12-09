export const welcomeStageLabels = [
  "Bienvenida", "Historia de Te Quiero", "Pausa para el café", "Factorial",
  "Visita a las oficinas", "Próximos pasos", "Cierre y dosier"
];

export const welcomeCoffeePrompts = [
  "¿Qué joya te recuerda a alguien especial?",
  "¿Qué te habría gustado saber antes de tu primer día en una tienda?",
  "¿Qué detalle hizo que te sintieras en casa en un equipo nuevo?"
];

export const welcomeChecklists = {
  3: {
    title: "Practicad en Factorial",
    items: [
      "Comprueba con quien imparte la sesión que puedes acceder a tu cuenta.",
      "Localiza dónde fichar al empezar y terminar el turno.",
      "Busca dónde consultar tus vacaciones y solicitar días.",
      "Encuentra el apartado de documentos."
    ]
  },
  4: {
    title: "Durante la visita",
    items: [
      "Presentaos a las personas de cada equipo y preguntad en qué pueden ayudaros en tienda.",
      "Recoge tu uniforme y tu cinta de identificación (lanyard)."
    ]
  },
  5: {
    title: "Tu vuelta a tienda",
    items: [
      "Confirma cuándo será tu primera sesión de formación y con quién.",
      "Acuerda con tu responsable cuándo comentaréis cómo han ido tus primeros días."
    ]
  }
};

export function emptyWelcomeProgress() {
  return {
    stage: 0,
    completed: [],
    choice: "",
    other: "",
    reason: "",
    answer: "",
    prompt: 0,
    checked: {},
    sharedInPerson: false,
    revealed: false
  };
}
