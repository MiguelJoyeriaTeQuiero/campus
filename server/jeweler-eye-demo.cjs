'use strict';

const directory = '/materiales/ojo-de-joyera/';

// Original training illustrations and Spanish synthetic narration. Each point is
// relative to its own square photograph, before any zoom or fit in the viewer.
function sample(slug, title, prompt, descriptions, target, explanation) {
  const views = descriptions.map(([label, alt], index) => ({
    label, alt, src: directory + slug + '-' + (index + 1) + '.webp'
  }));
  return {
    id: 'demo-ojo-' + slug, version: 1, status: 'published',
    title, prompt, views, target, explanation, audioUrl: directory + slug + '.wav'
  };
}

const demoCases = [
  sample('mosqueton', 'El mosquetón de la cadena',
    'Una clienta quiere saber dónde apoyar el dedo para abrir el cierre. En la vista frontal, señala la pequeña palanca que tendría que accionar.',
    [
      ['Vista frontal', 'Cadena de eslabones y cierre ovalado vistos desde arriba, sobre una superficie gris.'],
      ['Vista lateral', 'La misma cadena a la izquierda y el mecanismo de cierre visto de lado.']
    ],
    {viewIndex:0, x:.605, y:.315, rx:.085, ry:.082},
    'La palanca es la pestaña que sobresale del cuerpo del mosquetón. En una pieza de práctica, al presionarla suavemente se abre el cierre. Al soltarla, comprueba que vuelve a su posición.'),
  sample('garra', 'La piedra y su montura',
    'Antes de revisar cómo está sujeta la piedra, necesitas verla de lado. Abre esa vista y marca la punta de la garra que aparece en primer plano, junto al borde de la piedra.',
    [
      ['Vista superior', 'Anillo con piedra ovalada verde, aro dorado y cuatro sujeciones visibles.'],
      ['Vista lateral', 'Primer plano lateral de la piedra verde, sus sujeciones y la parte superior del aro.']
    ],
    {viewIndex:1, x:.411, y:.247, rx:.073, ry:.077},
    'En primer plano se distingue la punta redondeada de la garra. Sigue esa banda de metal desde el aro hacia arriba hasta el borde de la piedra. La imagen enseña dónde mirar. La firmeza se comprueba en el taller.'),
  sample('pendiente', 'El reverso del pendiente',
    'Desde delante ves la perla. Busca otra vista para mostrar a la clienta qué pieza extraíble debe sujetar por detrás al quitarse el pendiente.',
    [
      ['Vista frontal', 'Una perla de color crema vista de frente sobre fondo claro.'],
      ['Vista posterior', 'El pendiente de perfil muestra la perla, el poste recto y su cierre dorado.']
    ],
    {viewIndex:1, x:.813, y:.473, rx:.125, ry:.218},
    'La mariposa es la pieza de dos curvas que se desliza por el poste. Desde la parte delantera queda oculta. La vista posterior permite distinguir el cierre, el poste recto y la base de la perla.'),
  sample('guardapelo', 'El guardapelo',
    'Este colgante tiene una tapa que se abre. En la vista frontal, marca la bisagra sobre la que gira la tapa.',
    [
      ['Vista frontal', 'Guardapelo ovalado dorado con un motivo floral grabado en la tapa.'],
      ['Detalle oblicuo', 'El guardapelo inclinado deja ver su grosor, el dibujo de la tapa y parte del lateral.']
    ],
    {viewIndex:0, x:.266, y:.611, rx:.047, ry:.17},
    'A la izquierda de la tapa se ven varios tramos de metal alineados. Forman la bisagra que permite girar la tapa. La anilla de arriba cumple otra función. Por ella pasa la cadena.'),
  sample('hebilla', 'La hebilla del reloj',
    'La persona que trae el reloj dice que la lengüeta se mueve con dificultad. Abre la vista oblicua y señala dónde gira la lengüeta, justo en su unión con la correa.',
    [
      ['Vista superior', 'Correa azul y hebilla plateada vistas desde arriba.'],
      ['Vista oblicua', 'Detalle de la correa azul doblada sobre la base de la hebilla.']
    ],
    {viewIndex:1, x:.407, y:.399, rx:.079, ry:.084},
    'La lengüeta gira en el extremo que queda junto al cuero. Síguela desde su punta libre hasta ese pequeño eje. Al describir una incidencia, indicar el punto de giro ayuda al taller a localizarla.'),
  sample('acabado', 'Una alianza, dos acabados',
    'Busca la vista de detalle. En el centro de la alianza, marca una zona donde se aprecien las líneas finas del acabado cepillado.',
    [
      ['Vista general', 'Alianza plateada de banda ancha con dos bordes que reflejan la luz.'],
      ['Vista de detalle', 'La banda central y los bordes de la alianza vistos de cerca.']
    ],
    {viewIndex:1, x:.5, y:.583, rx:.41, ry:.127},
    'En la franja ancha se distinguen líneas finas que siguen la misma dirección. Ese es el detalle del acabado cepillado. Compara la franja con el borde estrecho, donde la luz forma un reflejo más definido.')
];

module.exports = {demoCases};
