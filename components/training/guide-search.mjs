const folds=text=>String(text??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const stopwords=new Set(["a","al","como","con","cual","de","del","el","en","es","la","las","lo","los","mi","para","por","que","se","un","una","y"]);
const equivalents=[
  ["limpiar","limpio","limpieza"],["quilate","kilate","quilates","kilates"],
  ["recoger","recogida","retirar"],["devolver","devolucion","devoluciones"],
  ["reservar","reserva","reservas"],["joya","joyas","pieza","piezas"]
];
const alternatives=new Map(equivalents.flatMap(words=>words.map(word=>[word,words])));

export function indexGuide(chapters) {
  return chapters.flatMap((chapter,chapterIndex)=>chapter.topics.map((topic,topicIndex)=>({
    chapter,topic,chapterIndex,topicIndex,id:topic.id,
    titleSearch:folds(topic.title),keywordsSearch:folds(topic.keywords),
    chapterSearch:folds(chapter.title),bodySearch:folds([topic.lead,...topic.steps,topic.tip].filter(Boolean).join(" "))
  })));
}

export function searchGuide(entries,query) {
  const phrase=folds(query);
  if (!phrase) return entries;
  const tokens=phrase.split(" ").filter(word=>!stopwords.has(word));
  if (!tokens.length) return [];
  function contains(haystack,token) {
    // Two-letter operation codes (CO, VR, RS, TR) should match whole words.
    return token.length<3?(" "+haystack+" ").includes(" "+token+" "):haystack.includes(token);
  }
  const scored=[];
  for (const entry of entries) {
    let score=entry.titleSearch.includes(phrase)?12:0;
    for (const token of tokens) {
      const words=alternatives.get(token) || [token];
      const matches=text=>words.some(word=>contains(text,word));
      const points=matches(entry.titleSearch)?8:matches(entry.keywordsSearch)?5:
        matches(entry.chapterSearch)?3:matches(entry.bodySearch)?1:0;
      if (!points) {score=0;break;}
      score+=points;
    }
    if (score) scored.push({entry,score});
  }
  return scored.sort((a,b)=>b.score-a.score).map(row=>row.entry);
}
