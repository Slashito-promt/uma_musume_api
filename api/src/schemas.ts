import { Type } from '@sinclair/typebox';

/**
 * Esquemas TypeBox: son la ÚNICA fuente de verdad para
 *   (1) validación de la respuesta, (2) documentación OpenAPI 3.1 y
 *   (3) tipado TypeScript. Garantiza que lo documentado == lo servido == lo verificado.
 */

export const AptitudeRank = { S: 0, A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7 } as const;

export const Aptitude = Type.Union(
  [Type.Literal('S'), Type.Literal('A'), Type.Literal('B'), Type.Literal('C'), Type.Literal('D'), Type.Literal('E'), Type.Literal('F'), Type.Literal('G')],
  { description: 'Grado de aptitud, de mejor a peor: S > A > B > C > D > E > F > G.', examples: ['A'] }
);

export const SourceMeta = Type.Object(
  {
    sourceId: Type.String({ description: 'Identificador de la fuente en data/sources.json.' }),
    file: Type.String({ description: 'Archivo crudo del que proviene el registro.' }),
    url: Type.String({ description: 'URL exacta (anclada a commit) de donde se descargó.' }),
    pinnedSha: Type.String({ description: 'Commit SHA al que está anclada la fuente.' }),
    retrievedAt: Type.String({ description: 'Fecha ISO de descarga.' }),
    language: Type.String(),
    confidence: Type.String({ description: 'high | medium | low' }),
    joinedFrom: Type.Optional(Type.Array(Type.String(), { description: 'Archivos combinados para construir el registro.' }))
  },
  { description: 'Trazabilidad del dato: de dónde viene y cuándo se obtuvo.' }
);

export const Pagination = {
  limit: Type.Integer({ minimum: 1, maximum: 100, default: 20, description: 'Resultados por página (máx. 100).' }),
  offset: Type.Integer({ minimum: 0, default: 0, description: 'Registros a saltar.' })
};

export const ListEnvelope = <T extends ReturnType<typeof Type.Object>>(item: T) =>
  Type.Object({
    total: Type.Integer({ description: 'Coincidencias totales (sin paginar).' }),
    limit: Type.Integer(),
    offset: Type.Integer(),
    data: Type.Array(item)
  });

export const ErrorResponse = Type.Object({
  error: Type.String(),
  message: Type.String(),
  statusCode: Type.Integer(),
  hint: Type.Optional(Type.String())
});

export const OptionText = Type.Array(Type.String(), { description: 'Texto literal tal como aparece en el juego.' });

/* ------------------------------- Entidades -------------------------------- */

export const UmamusumeVariant = Type.Object({
  cardId: Type.String({ description: 'ID de carta del juego.', examples: ['100101'] }),
  title: Type.Union([Type.String(), Type.Null()], { description: 'Título de la variante, p. ej. "[Special Dreamer]".' }),
  aptitudes: Type.Object({
    turf: Aptitude,
    dirt: Aptitude,
    sprint: Aptitude,
    mile: Aptitude,
    medium: Aptitude,
    long: Aptitude,
    front: Aptitude,
    pace: Aptitude,
    late: Aptitude,
    end: Aptitude
  }),
  growth: Type.Object({
    speed: Type.Integer(),
    stamina: Type.Integer(),
    power: Type.Integer(),
    guts: Type.Integer(),
    wit: Type.Integer()
  }, { description: 'Bonificadores de crecimiento (%), por estadística.' })
});

export const MandatoryRace = Type.Object({
  turn: Type.Integer({ description: 'Turno del calendario en que se corre.' }),
  isChoice: Type.Boolean(),
  options: Type.Array(
    Type.Object({
      raceName: Type.String(),
      grade: Type.Union([Type.String(), Type.Null()]),
      surface: Type.Union([Type.String(), Type.Null()]),
      distanceType: Type.Union([Type.String(), Type.Null()]),
      fans: Type.Union([Type.Integer(), Type.Null()])
    })
  )
});

export const MajorWin = Type.Object({
  name: Type.String(),
  years: Type.Array(Type.Integer()),
  raceId: Type.Union([Type.String(), Type.Null()], { description: 'Primera carrera del calendario del juego con ese nombre.' }),
  raceCount: Type.Integer({ description: 'Cuántas ediciones del calendario coinciden con ese nombre.' }),
  raceUrl: Type.Union([Type.String(), Type.Null()], { description: 'Enlace al listado filtrado por nombre, o null si esa carrera no está en el calendario del juego.' })
});

export const HorseSource = Type.Object({
  sourceId: Type.Union([Type.Literal('wikipedia-en'), Type.Literal('wikipedia-ja'), Type.Literal('both')]),
  file: Type.String(),
  url: Type.Union([Type.String(), Type.Null()]),
  pinnedSha: Type.Union([Type.String(), Type.Null()], { description: 'Revisión (revid) de Wikipedia a la que está anclado el dato.' }),
  retrievedAt: Type.Union([Type.String(), Type.Null()]),
  language: Type.String(),
  confidence: Type.String()
});

export const Horse = Type.Object({
  id: Type.String({ description: 'Mismo slug que el personaje.', examples: ['gold-ship'] }),
  umaId: Type.String(),
  name: Type.String({ description: 'Nombre del caballo real.' }),
  nameJa: Type.Union([Type.String(), Type.Null()]),
  sex: Type.Union([Type.String(), Type.Null()], { examples: ['Stallion'] }),
  colour: Type.Union([Type.String(), Type.Null()]),
  country: Type.Union([Type.String(), Type.Null()]),
  foaled: Type.Union([Type.String(), Type.Null()], { description: 'Fecha de nacimiento ISO.', examples: ['2009-03-06'] }),
  died: Type.Union([Type.String(), Type.Null()], { description: 'Fecha de fallecimiento ISO si consta en la fuente.' }),
  birthplace: Type.Union([Type.String(), Type.Null()], { description: 'Lugar de nacimiento declarado por la fuente.' }),
  sire: Type.Union([Type.String(), Type.Null()], { description: 'Padre.' }),
  sireJa: Type.Union([Type.String(), Type.Null()]),
  grandsire: Type.Union([Type.String(), Type.Null()]),
  dam: Type.Union([Type.String(), Type.Null()], { description: 'Madre.' }),
  damJa: Type.Union([Type.String(), Type.Null()]),
  damsire: Type.Union([Type.String(), Type.Null()], { description: 'Abuelo materno.' }),
  damsireJa: Type.Union([Type.String(), Type.Null()]),
  breeder: Type.Union([Type.String(), Type.Null()]),
  breederJa: Type.Union([Type.String(), Type.Null()]),
  owner: Type.Union([Type.String(), Type.Null()]),
  ownerJa: Type.Union([Type.String(), Type.Null()]),
  trainer: Type.Union([Type.String(), Type.Null()]),
  trainerJa: Type.Union([Type.String(), Type.Null()]),
  jockey: Type.Union([Type.String(), Type.Null()]),
  record: Type.Union([
    Type.Object({
      starts: Type.Integer(),
      wins: Type.Integer(),
      seconds: Type.Integer(),
      thirds: Type.Integer()
    }),
    Type.Null()
  ], { description: 'Récord de carreras tal como lo publica la fuente.' }),
  earningsJpy: Type.Union([Type.Integer(), Type.Null()], { description: 'Ganancias en yenes.' }),
  majorWins: Type.Array(MajorWin),
  majorWinsJa: Type.Union([Type.String(), Type.Null()]),
  awards: Type.Union([Type.String(), Type.Null()]),
  honours: Type.Union([Type.String(), Type.Null()]),
  summary: Type.Union([Type.String(), Type.Null()], { description: 'Sinopsis biográfica (intro de Wikipedia, texto literal de la fuente).' }),
  source: Type.String({ description: 'wikipedia-en | wikipedia-ja | both' }),
  fuentes: Type.Object({
    wikipediaEn: Type.Union([Type.Object({ title: Type.String(), revid: Type.Integer(), url: Type.String(), oldidUrl: Type.String() }), Type.Null()]),
    wikipediaJa: Type.Union([Type.Object({ title: Type.String(), revid: Type.Integer(), url: Type.String(), oldidUrl: Type.String() }), Type.Null()])
  }),
  _meta: HorseSource
});

export const Umamusume = Type.Object({
  id: Type.String({ description: 'Slug canónico del personaje.', examples: ['special-week'] }),
  name: Type.String(),
  variantCount: Type.Integer(),
  variants: Type.Array(UmamusumeVariant),
  distanceAptitudes: Type.Union([Type.Record(Type.String(), Aptitude), Type.Null()]),
  surfaceAptitudes: Type.Union([Type.Record(Type.String(), Aptitude), Type.Null()]),
  mandatoryRaces: Type.Array(MandatoryRace),
  raceOutcomes: Type.Array(Type.Object({ outcome: Type.String(), effects: OptionText })),
  realHorse: Type.Union([Horse, Type.Null()], { description: 'Caballo real en el que se basa el personaje (null si la fuente no tiene ficha).' }),
  _meta: SourceMeta
});

export const SupportCard = Type.Object({
  id: Type.String({ description: 'ID de carta de apoyo.', examples: ['10001'] }),
  name: Type.String(),
  title: Type.Union([Type.String(), Type.Null()]),
  type: Type.String({ description: 'Estadística que potencia: Speed, Stamina, Power, Guts, Wit, Friend, Pal...', examples: ['Speed'] }),
  rarity: Type.String({ description: 'R | SR | SSR', examples: ['SSR'] }),
  hasEvents: Type.Boolean(),
  events: Type.Array(Type.Object({ title: Type.String(), options: OptionText })),
  _meta: SourceMeta
});

export const Skill = Type.Object({
  id: Type.String({ examples: ['100381'] }),
  name: Type.String(),
  description: Type.Union([Type.String(), Type.Null()]),
  cost: Type.Union([Type.Integer(), Type.Null()], { description: 'Puntos de habilidad que cuesta.' }),
  iconId: Type.Union([Type.Integer(), Type.Null()]),
  evaluationPoints: Type.Union([Type.Integer(), Type.Null()], { description: 'Puntos de evaluación internos del juego.' }),
  condition: Type.Union([Type.String(), Type.Null()], { description: 'Condición cruda de activación (tal cual el master.mdb).' }),
  precondition: Type.Union([Type.String(), Type.Null()]),
  inherited: Type.Boolean({ description: 'Si puede heredarse vía factores.' }),
  communityTier: Type.Union([Type.Integer(), Type.Null()], { description: 'Tier según la comunidad (1 = mejor).' }),
  upgrade: Type.Union([Type.Integer(), Type.Null()], { description: 'ID de la habilidad en la que mejora (versión superior).' }),
  downgrade: Type.Union([Type.Integer(), Type.Null()], { description: 'ID de la habilidad en la que se degrada (versión inferior).' }),
  _meta: SourceMeta
});

export const Race = Type.Object({
  id: Type.String({ examples: ['tokyo-yushun-japanese-derby-senior-class-may-second-half'] }),
  key: Type.String(),
  name: Type.String(),
  date: Type.Union([Type.String(), Type.Null()]),
  track: Type.Union([Type.String(), Type.Null()], { examples: ['Tokyo'] }),
  course: Type.Union([Type.String(), Type.Null()]),
  direction: Type.Union([Type.String(), Type.Null()], { description: 'Left | Right' }),
  grade: Type.Union([Type.String(), Type.Null()], { examples: ['G1'] }),
  terrain: Type.Union([Type.String(), Type.Null()], { description: 'Turf | Dirt' }),
  distanceType: Type.Union([Type.String(), Type.Null()], { description: 'Sprint | Mile | Medium | Long' }),
  distanceMeters: Type.Union([Type.Integer(), Type.Null()]),
  fans: Type.Union([Type.Integer(), Type.Null()]),
  turnNumber: Type.Union([Type.Integer(), Type.Null()]),
  formatted: Type.Union([Type.String(), Type.Null()], { examples: ['Tokyo Turf 2400m (Long) Left'] }),
  _meta: SourceMeta
});

export const Epithet = Type.Object({
  id: Type.String(),
  name: Type.String(),
  bulletPoints: Type.Array(Type.String()),
  characters: Type.Array(Type.String()),
  scenarios: Type.Array(Type.String()),
  matchers: Type.Array(Type.Unknown()),
  _meta: SourceMeta
});

export const Scenario = Type.Object({
  id: Type.String({ examples: ['ura-finale'] }),
  name: Type.String(),
  eventCount: Type.Integer(),
  events: Type.Array(Type.Object({ title: Type.String(), options: OptionText })),
  _meta: SourceMeta
});

export const SearchHit = Type.Object({
  entity: Type.String({ examples: ['skill'] }),
  id: Type.String(),
  name: Type.String(),
  subtitle: Type.Union([Type.String(), Type.Null()], { description: 'Dato secundario identificativo (título, tipo, etc.).' }),
  score: Type.Number({ description: '1000 = coincidencia exacta; menor = más aproximada.' }),
  exact: Type.Boolean(),
  matched: Type.Array(Type.String(), { description: 'Campos que provocaron la coincidencia.' })
});
