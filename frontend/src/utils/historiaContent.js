// ─── Historia del Bajo Cauca (#historia): contenido editable ─────────────────────────────────────────────
// Se edita a mano, como utils/timelineItems.js. De aqui salen la pantalla screens/HistoryScreen.jsx y su mini mapa.
//
// PROVISIONAL: TODO este archivo esta por verificar. Los textos se redactaron a partir de las fuentes de
// HISTORIA_FUENTES (consultadas el 2026-12-02); no hay datos inventados. Wikipedia se cita en la version exacta
// leida (oldid) y no es una fuente primaria: lo que venga solo de ella hay que confirmarlo con la alcaldia o la
// Gobernacion. Lo que no se encontro con fuente queda como `pendiente` (se ve SOLO en desarrollo, nunca en
// produccion).
//
// QUE DEBE VERIFICAR EL EQUIPO DE TEJIDO:
//  1. Fundacion de Caucasia. Hay tres fechas: 1866 (texto actual de utils/municipalities.js, sin fuente), 1886
//     (12 de abril, llegada de Petrona Arrieta y sus hijos: Wikipedia y el aniversario que celebra el municipio)
//     y 1918 (Anuario Estadistico de Antioquia 2014, tabla 1.1.5). Aqui se cuenta 1886 como tradicion local y se
//     anota la discrepancia; la fecha oficial que la alcaldia use debe reemplazar esta nota. Corregir tambien
//     `description` de Caucasia en utils/municipalities.js ("fundada en 1866").
//  2. El Bagre: 1653 (primera mencion, segun la reseña municipal citada en Wikipedia) o 1675 (Anuario). Se usa
//     la redaccion conservadora "se menciona desde el siglo XVII".
//  3. Nombre del cacique de los yamesies: "Mayiba" (Wikipedia, Zaragoza) o "Mayaba" (Wikipedia, Taraza).
//  4. Zaragoza: el Anuario da 1770 como año de ereccion; confirmar con la alcaldia.
//  5. Reseñas oficiales de las alcaldias de Caucasia, Caceres, Nechi, El Bagre y Zaragoza (sus sitios no se
//     pudieron leer de forma automatica): contrastar cada parrafo.
//  6. Todo lo marcado `pendiente`.
//
// Campos:
//  HISTORIA_FUENTES: { clave: { corto (cita bajo cada capitulo), label (lista completa), url } }. Cada dato cita una o varias claves en `fuente`.
//  HISTORIA_CAPITULOS: [{ id (ancla: #historia/<id>), titulo, resumen, mapa ('region' | slug | [slugs]),
//    parrafos: [{ texto, fuente: [claves] }], datos: [{ etiqueta, valor, fuente }], pendiente: [texto] }]
//  HISTORIA_MUNICIPIOS: [{ slug, fundacion, ereccion, texto, fuente, nota }] (nombre e imagen salen de
//    utils/municipalities.js y de las imagenes del admin).

export const HISTORIA_FUENTES = {
  anuario: {
    corto: 'Anuario Estadístico de Antioquia 2014',
    label: 'Gobernación de Antioquia, Anuario Estadístico de Antioquia 2014, tabla 1.1.5 «Año de fundación y erección de los municipios» (basada en Arango Mejía, Monografías de Antioquia, 1941; Gómez, Monografías de las parroquias y municipios, 1951-1952; Sierra García, Cronología antioqueña)',
    url: 'https://www.antioquia.gov.co/images/pdf/anuario2014/es-CO/capitulos/generalidades/aspectos/historicos/cp-1-1-1-5.html',
  },
  alcaldiaTaraza: {
    corto: 'Alcaldía de Tarazá',
    label: 'Alcaldía de Tarazá, «Pasado, presente y futuro» (reseña histórica)',
    url: 'https://taraza-antioquia.gov.co/MiMunicipio/Paginas/Pasado-Presente-y-Futuro.aspx',
  },
  wpBajoCauca: { corto: 'Wikipedia: Bajo Cauca', label: 'Wikipedia, «Bajo Cauca» (versión del 5 de junio de 2026)', url: 'https://es.wikipedia.org/w/index.php?oldid=173800922' },
  wpCaucasia: { corto: 'Wikipedia: Caucasia', label: 'Wikipedia, «Caucasia» (versión del 18 de octubre de 2026)', url: 'https://es.wikipedia.org/w/index.php?oldid=175879063' },
  wpCaceres: { corto: 'Wikipedia: Cáceres', label: 'Wikipedia, «Cáceres (Antioquia)» (versión del 2 de diciembre de 2026)', url: 'https://es.wikipedia.org/w/index.php?oldid=176571465' },
  wpTaraza: { corto: 'Wikipedia: Tarazá', label: 'Wikipedia, «Tarazá» (versión del 3 de octubre de 2026)', url: 'https://es.wikipedia.org/w/index.php?oldid=175645789' },
  wpNechi: { corto: 'Wikipedia: Nechí', label: 'Wikipedia, «Nechí» (versión del 2 de octubre de 2026)', url: 'https://es.wikipedia.org/w/index.php?oldid=175631275' },
  wpElBagre: { corto: 'Wikipedia: El Bagre', label: 'Wikipedia, «El Bagre» (versión del 2 de octubre de 2026)', url: 'https://es.wikipedia.org/w/index.php?oldid=175630853' },
  wpZaragoza: { corto: 'Wikipedia: Zaragoza', label: 'Wikipedia, «Zaragoza (Antioquia)» (versión del 3 de octubre de 2026)', url: 'https://es.wikipedia.org/w/index.php?oldid=175646174' },
};

export const HISTORIA_CAPITULOS = [
  {
    id: 'territorio',
    titulo: 'El territorio y el río',
    resumen: 'Donde la cordillera se acaba y el agua manda.',
    mapa: 'region',
    parrafos: [
      {
        texto: 'El Bajo Cauca es una de las nueve subregiones de Antioquia. Ocupa las últimas estribaciones de la cordillera Central, entre las serranías de Ayapel y San Lucas, sobre la cuenca de los ríos Cauca y Nechí.',
        fuente: ['wpBajoCauca'],
      },
      {
        texto: 'Es tierra caliente de principio a fin: no tiene grandes cimas, y su parte norte, donde quedan las cabeceras de Caucasia y Nechí, ya pertenece a la llanura del Caribe.',
        fuente: ['wpBajoCauca'],
      },
      {
        texto: 'Los ríos que bajan al Cauca, como el Tarazá, el Man y el Tamaná, decidieron cómo se pobló la región: por ellos entraron y salieron buscadores de oro, canoas y barcos de vapor, comerciantes y el ganado que iba hacia Medellín.',
        fuente: ['wpCaceres'],
      },
    ],
    datos: [
      { etiqueta: 'Municipios', valor: '6', fuente: ['wpBajoCauca', 'anuario'] },
      { etiqueta: 'Extensión', valor: '8.485 km², cerca del 13,5 % de Antioquia', fuente: ['wpBajoCauca'] },
      { etiqueta: 'Ríos principales', valor: 'Cauca y Nechí', fuente: ['wpBajoCauca'] },
    ],
    pendiente: ['Fuente oficial (Gobernación o IGAC) para la extensión y la geografía física de la subregión.'],
  },
  {
    id: 'primeros-pueblos',
    titulo: 'Los primeros pueblos',
    resumen: 'Antes del oro de los españoles, el oro de la orfebrería.',
    mapa: 'region',
    parrafos: [
      {
        texto: 'Antes de la llegada de los españoles, el territorio de Cáceres estaba habitado por pueblos indígenas que las fuentes llaman nutabes y tahamíes.',
        fuente: ['wpCaceres'],
      },
      {
        texto: 'En las vegas del río Nechí, cerca de lo que hoy es Zaragoza, vivían los yamesíes, un pueblo minero que gobernaba el cacique Mayiba cuando llegaron los conquistadores.',
        fuente: ['wpZaragoza'],
      },
      {
        texto: 'Hacia el norte, en la zona de Nechí, habitaban comunidades zenúes de la vertiente zenufana, orfebres y cultivadoras de las tierras bajas, con canales de los que aún quedan vestigios.',
        fuente: ['wpNechi'],
      },
      {
        texto: 'El mismo nombre de Nechí guarda esa memoria: viene de la lengua de los catíos, en la que «ne» es oro y «chí», puro o natural.',
        fuente: ['wpNechi'],
      },
    ],
    datos: [],
    pendiente: ['Fuente arqueológica (ICANH o Universidad de Antioquia) sobre los pueblos prehispánicos de la subregión.'],
  },
  {
    id: 'colonia',
    titulo: 'Colonia, minería y fundaciones',
    resumen: 'Los pueblos más antiguos de Antioquia nacieron buscando oro.',
    mapa: ['caceres', 'zaragoza', 'nechi', 'elbagre'],
    parrafos: [
      {
        texto: 'El Bajo Cauca fue de las primeras regiones de Antioquia en ser colonizadas: Cáceres y Zaragoza nacieron como puestos de avanzada hacia el interior y hacia el oro de la zona.',
        fuente: ['wpBajoCauca'],
      },
      {
        texto: 'En 1576 el capitán Gaspar de Rodas fundó San Martín de Cáceres a orillas del Cauca, con treinta ranchos. Cinco años después, el 14 de septiembre de 1581, fundó Zaragoza de las Palmas, rodeada de las palmas que le dieron nombre.',
        fuente: ['wpCaceres', 'wpZaragoza', 'anuario'],
      },
      {
        texto: 'En 1636 se fundó San Antonio de Bermejal, el actual Nechí: un puerto de descanso para quienes subían por el Cauca y el Nechí desde Cartagena. En 1788 el visitador Juan Antonio Mon y Velarde lo rebautizó San José de Nechí.',
        fuente: ['wpNechi', 'anuario'],
      },
      {
        texto: 'El Bagre aparece en los registros desde el siglo XVII, ligado desde el principio a la minería de Zaragoza.',
        fuente: ['wpElBagre', 'anuario'],
      },
      {
        texto: 'Esa minería se sostuvo con trabajo esclavizado. Buena parte de la gente de Cáceres desciende de las personas africanas traídas desde Cartagena de Indias durante la Colonia.',
        fuente: ['wpCaceres', 'wpElBagre'],
      },
    ],
    datos: [
      { etiqueta: 'Cáceres', valor: 'fundada en 1576', fuente: ['anuario', 'wpCaceres'] },
      { etiqueta: 'Zaragoza', valor: 'fundada en 1581', fuente: ['anuario', 'wpZaragoza'] },
      { etiqueta: 'Nechí', valor: 'fundada en 1636', fuente: ['anuario', 'wpNechi'] },
    ],
    pendiente: [],
  },
  {
    id: 'siglo-xx',
    titulo: 'Siglo XX: colonización, ganadería y carreteras',
    resumen: 'La carretera cambió el centro de gravedad de la región.',
    mapa: ['caucasia', 'taraza', 'elbagre', 'nechi'],
    parrafos: [
      {
        texto: 'Cáceres se volvió municipio en 1903. El resto del mapa municipal actual se formó a lo largo del siglo.',
        fuente: ['anuario', 'wpCaceres'],
      },
      {
        texto: 'La construcción de la carretera Troncal de Occidente le dio peso a Caucasia: en 1942 una ordenanza departamental la convirtió en cabecera municipal.',
        fuente: ['wpCaucasia', 'anuario'],
      },
      {
        texto: 'Tarazá empezó a formarse en 1953 a orillas del río que le da nombre, cuando todavía era parte de Cáceres. En 1959 fue inspección, con el nombre de Puerto Bijao, y en 1979 se volvió municipio.',
        fuente: ['alcaldiaTaraza', 'anuario'],
      },
      {
        texto: 'El Bagre creció alrededor de una empresa minera, en un caserío que se llamó Bijao por los techos de esa hoja. La Asamblea de Antioquia lo creó como municipio con la Ordenanza 22 de 1979, vigente desde el 1 de enero de 1980.',
        fuente: ['wpElBagre', 'anuario'],
      },
      {
        texto: 'Nechí, que había sido corregimiento de Caucasia, volvió a ser municipio el 1 de enero de 1982.',
        fuente: ['wpNechi', 'anuario'],
      },
    ],
    datos: [
      { etiqueta: 'Caucasia', valor: 'municipio desde 1942', fuente: ['anuario', 'wpCaucasia'] },
      { etiqueta: 'Tarazá', valor: 'municipio desde 1979', fuente: ['anuario', 'alcaldiaTaraza'] },
      { etiqueta: 'El Bagre', valor: 'municipio desde 1980', fuente: ['anuario', 'wpElBagre'] },
      { etiqueta: 'Nechí', valor: 'municipio desde 1982', fuente: ['anuario', 'wpNechi'] },
    ],
    pendiente: [
      'Fuente sobre la colonización y la ganadería del siglo XX en la subregión.',
      'Año en que la Troncal de Occidente llegó a Caucasia.',
    ],
  },
  {
    id: 'hoy',
    titulo: 'El Bajo Cauca hoy',
    resumen: 'Un territorio de paso que también es un lugar para quedarse.',
    mapa: 'region',
    parrafos: [
      {
        texto: 'Por su lugar entre el interior de Antioquia y el Caribe, la subregión es un punto de intercambio de bienes y servicios. Vive de la minería de oro y plata, la agricultura, la ganadería, la piscicultura y la madera.',
        fuente: ['wpBajoCauca'],
      },
      {
        texto: 'Es también una región diversa: tiene 12 de los 56 resguardos indígenas de Antioquia, de mayoría zenú, y comunidades embera chamí y embera katío, además de una de las mayores poblaciones afrocolombianas del departamento.',
        fuente: ['wpBajoCauca'],
      },
      {
        texto: 'Carga retos grandes: buena parte de la minería es ilegal, y la pobreza y el desplazamiento siguen marcando a muchas familias. Contar su cultura es otra forma de cuidarla.',
        fuente: ['wpBajoCauca'],
      },
    ],
    datos: [
      { etiqueta: 'Habitantes', valor: '260.681 (2020)', fuente: ['wpBajoCauca'] },
      { etiqueta: 'En las cabeceras', valor: '63 %', fuente: ['wpBajoCauca'] },
      { etiqueta: 'Centros poblados y veredas', valor: '53 y 300', fuente: ['wpBajoCauca'] },
    ],
    pendiente: ['Cifras de población actualizadas del DANE (proyección vigente) en lugar de las de Wikipedia.'],
  },
  {
    id: 'caucasia',
    titulo: 'Caucasia, la capital del río',
    resumen: 'De un caserío de cañafístulas a la capital del Bajo Cauca.',
    mapa: 'caucasia',
    parrafos: [
      {
        texto: 'Caucasia es hoy el principal centro urbano y comercial del Bajo Cauca, y por eso la llaman su capital. Limita con Córdoba por el norte, con Nechí y El Bagre por el oriente, con Zaragoza por el sur y con Cáceres por el occidente.',
        fuente: ['wpCaucasia'],
      },
      {
        texto: 'La tradición local cuenta que el 12 de abril de 1886 doña Petrona Arrieta y sus hijos, Clemente y Leopoldo Arrieta Viloria, llegaron a una loma junto al río Cauca cubierta de árboles de cañafístula y levantaron allí sus chozas. Pronto llegaron otras familias de río arriba y de Bocas de Man, y el caserío tomó el nombre de esos árboles: Cañafístula.',
        fuente: ['wpCaucasia'],
      },
      {
        texto: 'A comienzos del siglo XX Cañafístula ya tenía más de sesenta casas de paja. En 1910 se convirtió en inspección de policía.',
        fuente: ['wpCaucasia'],
      },
      {
        texto: 'En 1927 el obispo Miguel Ángel Builes y los líderes cívicos del pueblo propusieron cambiarle el nombre por el de Caucasia. Ese mismo año se aprobó, y en mayo el caserío pasó a ser corregimiento.',
        fuente: ['wpCaucasia'],
      },
      {
        texto: 'Con la carretera Troncal de Occidente llegó su despegue: el 7 de julio de 1942, por la Ordenanza 05, Caucasia se volvió cabecera municipal, y lo que había sido el municipio de Nechí quedó bajo su administración hasta 1982.',
        fuente: ['wpCaucasia', 'wpNechi', 'anuario'],
      },
    ],
    datos: [
      { etiqueta: 'Origen', valor: 'caserío de Cañafístula; la tradición local lo fecha el 12 de abril de 1886', fuente: ['wpCaucasia'] },
      { etiqueta: 'Nombre de Caucasia', valor: '1927', fuente: ['wpCaucasia'] },
      { etiqueta: 'Municipio', valor: '1942', fuente: ['anuario', 'wpCaucasia'] },
    ],
    nota: 'Las fuentes no coinciden en el año de fundación: la tradición local habla de 1886 y el Anuario Estadístico de Antioquia registra 1918.',
    pendiente: [
      'Fecha oficial de fundación según la Alcaldía de Caucasia (1886 contra 1918; ver la nota).',
      'Historia del malecón, de los barrios y de la vida cultural de Caucasia, con fuente.',
    ],
  },
];

export const HISTORIA_MUNICIPIOS = [
  {
    slug: 'caucasia',
    fundacion: '1886 (tradición local)',
    ereccion: '1942',
    texto: 'El caserío de Cañafístula se volvió Caucasia en 1927 y cabecera municipal en 1942, con la llegada de la Troncal de Occidente.',
    fuente: ['wpCaucasia', 'anuario'],
    nota: 'El Anuario Estadístico de Antioquia registra 1918 como año de fundación.',
  },
  {
    slug: 'caceres',
    fundacion: '1576',
    ereccion: '1903',
    texto: 'Uno de los pueblos más antiguos de Antioquia: Gaspar de Rodas lo fundó como San Martín de Cáceres. Su historia está atada al oro y a las familias afro que llegaron desde Cartagena.',
    fuente: ['anuario', 'wpCaceres'],
  },
  {
    slug: 'taraza',
    fundacion: '1953',
    ereccion: '1979',
    texto: 'Se formó a orillas del río Tarazá cuando era parte de Cáceres; fue Puerto Bijao antes de ser municipio.',
    fuente: ['alcaldiaTaraza', 'anuario'],
  },
  {
    slug: 'nechi',
    fundacion: '1636',
    ereccion: '1982',
    texto: 'Nació como San Antonio de Bermejal, puerto de descanso entre el Cauca y el Nechí. Su nombre catío quiere decir «oro puro».',
    fuente: ['anuario', 'wpNechi'],
  },
  {
    slug: 'elbagre',
    fundacion: 'siglo XVII',
    ereccion: '1980',
    texto: 'Mencionado desde el siglo XVII y ligado a la minería de Zaragoza, creció en el siglo XX alrededor de una empresa minera.',
    fuente: ['wpElBagre', 'anuario'],
    nota: 'Las fuentes dan 1653 (primera mención) y 1675 (Anuario).',
  },
  {
    slug: 'zaragoza',
    fundacion: '1581',
    ereccion: '1770',
    texto: 'Zaragoza de las Palmas, fundada por Gaspar de Rodas en la confluencia del Nechí y el Porce, cerca de un pueblo minero yamesí.',
    fuente: ['anuario', 'wpZaragoza'],
  },
];
