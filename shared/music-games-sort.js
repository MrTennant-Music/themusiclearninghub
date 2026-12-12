/* New boards use shared source facts. Recipes preserve the exact board in compact QR links. */
(function(root,factory){const api=typeof module==='object'&&module.exports?factory(require('../music-games/core'),require('./music-games-sort-data'),require('./music-games-facts'),require('./concept-level-priority')):factory(root.IGCore,root.MLHSortData,root.MLHFacts,root.MLHConceptLevelPriority);if(typeof module==='object'&&module.exports)module.exports=api;else root.MLHSort=api;})(typeof globalThis==='undefined'?this:globalThis,function(C,D,F,prioritise){
 'use strict';
 const factsEnabled=false;
 const levels=['N3','N4','N5','H','AH'],elements=['Style','Melody/harmony','Rhythm/tempo','Texture/structure/form','Timbre'];
 const types={all:'Headings',elements:'Headings',styles:'Styles',instruments:'Instrument Families',periods:'Musical Periods',facts:'Facts'};
 const names=new Map(D.concepts.map(c=>[c.id,c]));

 // Catalogue recordings with clear examples of each selected style.
 // Keep the original recording keys so saved boards and QR codes still work.
 const styleRecordings=[
  ["Blues", [
   ["01","excerpts/01. National 3/01. Styles/Blues/Albert King - Born Under a Bad Sign.m4a"],
   ["02","excerpts/01. National 3/01. Styles/Blues/B.B. King - Sweet Little Angel.m4a"],
   ["04","excerpts/01. National 3/01. Styles/Blues/Bessie Smith - St. Louis Blues.m4a"],
  ]],
  ["Jazz", [
   ["01","excerpts/01. National 3/01. Styles/Jazz/Art Pepper - Birk's Works.m4a"],
   ["03","excerpts/01. National 3/01. Styles/Jazz/Benny Goodman - Sing, Sing, Sing (With a Swing).m4a"],
   ["04","excerpts/01. National 3/01. Styles/Jazz/Billie Holiday - All of Me.m4a"],
  ]],
  ["Latin American", [
   ["01","excerpts/01. National 3/01. Styles/Latin American/Buena Vista Social Club - Chan Chan.m4a"],
   ["02","excerpts/01. National 3/01. Styles/Latin American/Celia Cruz - La Vida Es Un Carnaval.m4a"],
   ["03","excerpts/01. National 3/01. Styles/Latin American/El Gran Combo - Me liberé.m4a"],
  ]],
  ["Musical", [
   ["01","excerpts/01. National 3/01. Styles/Musical/From Cats - Memory.m4a"],
   ["02","excerpts/01. National 3/01. Styles/Musical/From Fiddler on the Roof - If I Were a Rich Man.m4a"],
   ["03","excerpts/01. National 3/01. Styles/Musical/From Hairspray - You Can’t Stop the Beat.m4a"],
  ]],
  ["Rock", [
   ["01","excerpts/01. National 3/01. Styles/Rock/AC – DC - Back in Black.m4a"],
   ["02","excerpts/01. National 3/01. Styles/Rock/Biffy Clyro - Black Chandelier.m4a"],
   ["03","excerpts/01. National 3/01. Styles/Rock/Bon Jovi - Livin’ on a Prayer.m4a"],
  ]],
  ["Rock 'n' Roll", [
   ["01","excerpts/01. National 3/01. Styles/Rock 'n' Roll/Bill Haley & His Comets - (We’re Gonna) Rock Around the Clock.m4a"],
   ["02","excerpts/01. National 3/01. Styles/Rock 'n' Roll/Buddy Holly - Rave On.m4a"],
   ["03","excerpts/01. National 3/01. Styles/Rock 'n' Roll/Carl Perkins - Blue Suede Shoes.m4a"],
  ]],
  ["African Music", [
   ["01","excerpts/02. National 4/01. Styles/African Music/Africana Fefeworwor Dance Ensemble - Agbadza.m4a"],
   ["02","excerpts/02. National 4/01. Styles/African Music/Bassidi and Khalifa Kone - Balafon and Djembe Duet.m4a"],
   ["03","excerpts/02. National 4/01. Styles/African Music/Brown Ghanaian Drumming Ensemble - Adowa.m4a"],
  ]],
  ["Baroque", [
   ["02","excerpts/02. National 4/01. Styles/Baroque/Antonio Vivaldi - Gloria in D Major, RV 589 - I. Gloria in excelsis Deo.m4a"],
   ["04","excerpts/02. National 4/01. Styles/Baroque/Johann Sebastian Bach - Brandenburg Concerto No. 3 in G Major, BWV 1048 - I. Allegro.m4a"],
   ["11","excerpts/02. National 4/01. Styles/Baroque/Arcangelo Corelli - Concerto Grosso in D Major, Op. 6 No. 4 - I. Adagio – Allegro.m4a"],
  ]],
  ["Mouth Music", [
   ["03","excerpts/02. National 4/01. Styles/Mouth Music/Brian Ó hEadhra - Mouth music – 02.m4a"],
   ["04","excerpts/02. National 4/01. Styles/Mouth Music/Mac-Talla - Mouth music – 04.m4a"],
  ]],
  ["Ragtime", [
   ["01","excerpts/02. National 4/01. Styles/Ragtime/James Scott - Frog Legs Rag.m4a"],
   ["03","excerpts/02. National 4/01. Styles/Ragtime/Joseph Lamb - American Beauty Rag.m4a"],
   ["05","excerpts/02. National 4/01. Styles/Ragtime/Scott Joplin - The Ragtime Dance - A Stop-Time Two-Step.m4a"],
  ]],
  ["Reggae", [
   ["01","excerpts/02. National 4/01. Styles/Reggae/Bob Marley & The Wailers - Could You Be Loved.m4a"],
   ["03","excerpts/02. National 4/03. Rhythm and Tempo/Syncopation/Bob Marley & The Wailers - Three Little Birds 2.m4a"],
   ["04","excerpts/02. National 4/01. Styles/Reggae/Burning Spear - Follow Marcus Garvey.m4a"],
  ]],
  ["Celtic Rock", [
   ["01","excerpts/03. National 5/01. Styles/Celtic Rock/Fiddler's Green - The Congress Reel.m4a"],
   ["02","excerpts/03. National 5/01. Styles/Celtic Rock/Horslips - Dearg Doom.m4a"],
   ["07","excerpts/03. National 5/01. Styles/Celtic Rock/Runrig - Loch Lomond 2.m4a"],
  ]],
  ["Gospel", [
   ["01","excerpts/03. National 5/01. Styles/Gospel/103rd Street Gospel Choir - I'd Sho' Shout About It.m4a"],
   ["02","excerpts/03. National 5/01. Styles/Gospel/ACM Gospel Choir - He Reigns.m4a"],
   ["03","excerpts/03. National 5/01. Styles/Gospel/Aretha Franklin - Mary, Don’t You Weep.m4a"],
  ]],
  ["Indian", [
   ["01","excerpts/03. National 5/01. Styles/Indian/Anoushka Shankar - Pancham Se Gara.m4a"],
   ["02","excerpts/03. National 5/01. Styles/Indian/Anupama Bhagwat - Raag Mishra Kafi.m4a"],
   ["03","excerpts/03. National 5/01. Styles/Indian/Budhaditya Mukherjee - Raag Darbari Kanada.m4a"],
  ]],
  ["Minimalist", [
   ["01","excerpts/03. National 5/01. Styles/Minimalist/Philip Glass - Glass Pieces – III. Funeral of Amenhotep III (from Akhnaten).m4a"],
   ["04","excerpts/03. National 5/01. Styles/Minimalist/John Adams - Shaker Loops – I. Shaking and Trembling.m4a"],
   ["05","excerpts/03. National 5/01. Styles/Minimalist/Michael Nyman - The Draughtsman’s Contract – Chasing Sheep Is Best Left to Shepherds.m4a"],
  ]],
  ["Pibroch", [
   ["01","excerpts/03. National 5/01. Styles/Pibroch/Andrew Carlisle - Farewell to the Laird of Islay.m4a"],
   ["02","excerpts/03. National 5/01. Styles/Pibroch/Jim McGillivray - His Fathers Lament for Donald Mac Kenzie.m4a"],
   ["09","excerpts/03. National 5/01. Styles/Pibroch/Pipe Major William Livingstone - A Flame of Wrath for Squinting Patrick.m4a"],
  ]],
  ["Impressionist", [
   ["02","excerpts/04. Higher/01. Styles/Impressionist/Claude Debussy - Images, Book II, L. 111 - I. Cloches à travers les feuilles.m4a"],
   ["04","excerpts/04. Higher/01. Styles/Impressionist/Claude Debussy - La mer, L. 109 - II. Jeux de vagues.m4a"],
   ["15","excerpts/04. Higher/01. Styles/Impressionist/Maurice Ravel - Miroirs, M. 43 - III. Une barque sur l’océan.m4a"],
  ]],
  ["Jazz Funk", [
   ["01","excerpts/04. Higher/01. Styles/Jazz Funk/Billy Cobham - Panhandler.m4a"],
   ["03","excerpts/04. Higher/01. Styles/Jazz Funk/Bob James - Nautilus.m4a"],
   ["04","excerpts/04. Higher/01. Styles/Jazz Funk/Deodato - Also Sprach Zarathustra (2001).m4a"],
  ]],
  ["Mass", [
   ["01","excerpts/04. Higher/01. Styles/Mass/Johann Sebastian Bach - Mass in B Minor, BWV 232 - Kyrie.m4a"],
   ["02","excerpts/04. Higher/01. Styles/Mass/Ludwig van Beethoven - Mass in C Major, Op. 86 - I. Kyrie.m4a"],
   ["03","excerpts/04. Higher/01. Styles/Mass/Leonard Bernstein - Mass - VI. Gloria – Gloria Tibi.m4a"],
  ]],
  ["Plainchant", [
   ["01","excerpts/04. Higher/01. Styles/Plainchant/Traditional - Ave maris stella (Hymn).m4a"],
   ["02","excerpts/04. Higher/01. Styles/Plainchant/Traditional - Requiem aeternam dona eis, Domine.m4a"],
  ]],
  ["Soul Music", [
   ["01","excerpts/04. Higher/01. Styles/Soul Music/Al Green - Let’s Stay Together.m4a"],
   ["02","excerpts/04. Higher/01. Styles/Soul Music/Aretha Franklin - Respect 2.m4a"],
   ["06","excerpts/04. Higher/01. Styles/Soul Music/Etta James - I’d Rather Go Blind.m4a"],
  ]],
  ["String Quartet", [
   ["01","excerpts/04. Higher/05. Timbre/String Quartet/Alexander Borodin - String Quartet No. 2 in D Major - III. Nocturne (Andante).m4a"],
   ["02","excerpts/04. Higher/05. Timbre/String Quartet/Béla Bartók - String Quartet No. 1 in A Minor, Op. 7, Sz. 40, BB 52 – I. Lento.m4a"],
   ["03","excerpts/04. Higher/05. Timbre/String Quartet/Ludwig van Beethoven - String Quartet No. 4 in C Minor, Op. 18 No. 4 – I. Allegro ma non tanto.m4a"],
  ]],
  ["Ballett", [
   ["01","excerpts/05. Advanced Higher/01. Styles/Ballett/Thomas Greaves - Come Away, Sweet Love.m4a"],
   ["02","excerpts/05. Advanced Higher/01. Styles/Ballett/Thomas Morley - The First Book of Ballets to Five Voices – Dainty Fine Sweet Nymph.m4a"],
   ["12","excerpts/05. Advanced Higher/01. Styles/Ballett/Thomas Weelkes - Ballets & Madrigals, Vol. 1 - No. 8, Hark, All Ye Lovely Saints Above.m4a"],
  ]],
  ["Electronic Dance Music (EDM)", [
   ["01","excerpts/05. Advanced Higher/01. Styles/Electronic Dance Music (EDM)/Avicii - Levels 2.m4a"],
   ["02","excerpts/05. Advanced Higher/01. Styles/Electronic Dance Music (EDM)/Calvin Harris - Summer.m4a"],
   ["03","excerpts/05. Advanced Higher/01. Styles/Electronic Dance Music (EDM)/Chase And Status - End Credits.m4a"],
  ]],
  ["Galliard", [
   ["01","excerpts/05. Advanced Higher/01. Styles/Galliard/John Dowland - Captain Digorie Piper’s Galliard, P. 19.m4a"],
   ["08","excerpts/05. Advanced Higher/01. Styles/Galliard/Orlando Gibbons - Galliard in G for Six Viols, MB 48 - 42.m4a"],
   ["09","excerpts/05. Advanced Higher/01. Styles/Galliard/Anthony Holborne - The Fairie-Round, No. 63 from Pavans, Galliards, Almains and Other Short Aeirs.m4a"],
  ]],
  ["Pavan", [
   ["01","excerpts/05. Advanced Higher/01. Styles/Pavan/Thoinot Arbeau - Orchésographie - Belle qui tiens ma vie (Pavane).m4a"],
   ["02","excerpts/05. Advanced Higher/01. Styles/Pavan/William Byrd - Pavan “The Earl of Salisbury”, BK 15.m4a"],
   ["03","excerpts/05. Advanced Higher/01. Styles/Pavan/John Dowland - Lachrimae, or Seven Tears Figured in Seven Passionate Pavans - I. Lachrimae antiquae.m4a"],
  ]],
  ["Serial", [
   ["01","excerpts/05. Advanced Higher/01. Styles/Serial/Arnold Schoenberg - Suite for Piano, Op. 25 - V. Menuett – Trio.m4a"],
   ["05","excerpts/05. Advanced Higher/01. Styles/Serial/Alban Berg - Lyric Suite for String Quartet – I. Allegretto gioviale.m4a"],
   ["06","excerpts/05. Advanced Higher/01. Styles/Serial/Luigi Dallapiccola - Quaderno musicale di Annalibera – VIII. Ritmi (Allegro).m4a"],
  ]],
 ];
 const styleConcepts=new Map(D.concepts.filter(concept=>concept.categories.includes('Style')).map(concept=>[concept.name.toLowerCase(),concept]));
 const styles=new Map(styleRecordings.map(([folder,files])=>{
  const concept=styleConcepts.get(folder.toLowerCase());
  return [concept.name,files.map(([key,file])=>({
   key:concept.id+':'+key,
   conceptId:concept.id,
   src:'./audio/concept-library/'+file.split('/').map(encodeURIComponent).join('/')
  }))];
 }));
 const overlappingStyles=[['Blues','Soul music'],["Rock 'n' roll",'Celtic rock'],['Rock',"Rock 'n' roll"]];
 const levelStylesFamily='level-styles';
 const styleConceptForGroup=group=>names.get(styles.get(group)?.[0].conceptId);
 const styleCollection={type:'styles',title:'Styles',audio:true,icon:'./music-dictionary/quiz-icons/styles-speaker.png'};
 function inScope(c,level,below){return c.level===level||below&&levels.indexOf(c.level)<=levels.indexOf(level);}
 function eligibleStyles(level){
  return [...styles].filter(([name,recordings])=>recordings.length>=3&&inScope(styleConceptForGroup(name),level,true)).map(([name])=>name);
 }
 const collections=[...levels.map(level=>({...styleCollection,level,count:eligibleStyles(level).length})),...levels.map(level=>({type:'facts',level,title:'Facts',get count(){return F.pool(level).length;},icon:'./ui-icons/concept-sort-facts.png'})),{type:'instruments',level:'N5',title:'Instrument Families',count:D.instruments.length,icon:'./music-dictionary/quiz-icons/instruments-ensembles-orchestra.png'},...Object.entries(D.musicalPeriods).map(([level,bank])=>({type:'periods',level,title:'Musical Periods',count:bank.cards.length,icon:'./ui-icons/musical-periods-beethoven-transparent.png'}))].filter(row=>factsEnabled||row.type!=='facts');
 function availableTypes(level){return ['elements',...collections.filter(c=>c.level===level).map(c=>c.type)];}
 function styleFits(group,groups){
  return !overlappingStyles.some(pair=>pair.includes(group)&&groups.some(other=>other!==group&&pair.includes(other)));
 }
 function restoreStyles(recipe){
  const {groups,cards}=recipe;
  const counts=groups.map(group=>cards.filter(card=>card.group===group).length);
  // Previously shared rounds had one clip in each of three groups.
  const legacy=recipe.family!==levelStylesFamily&&cards.length===3&&counts.filter(count=>count===1).length===3;
  const complete=cards.length===12&&counts.every(count=>count===3);
  if(groups.length!==4||(!complete&&!legacy)||new Set(cards.map(card=>card.key)).size!==cards.length||groups.some(group=>!styles.has(group)||!styleFits(group,groups)))throw Error('Styles needs three different excerpts in each of four groups.');
  if(recipe.family===levelStylesFamily&&groups.some(group=>!inScope(styleConceptForGroup(group),recipe.level,recipe.includeBelow)))throw Error('A style is outside the levels allowed for this round.');
  const items=cards.map((card,index)=>{
   const recording=groups.includes(card.group)&&styles.get(card.group).find(row=>row.key===card.key);
   if(!recording)throw Error('This style recording is unavailable.');
   return {id:'sort-card-'+index,prompt:'',answer:card.group,group:card.group,acceptedGroups:[card.group],sourceConceptId:recording.conceptId,media:{type:'audio',src:recording.src,name:'Excerpt '+(index+1)}};
  });
  return makeSortActivity(recipe,items,'Play each excerpt and place it in the matching style.');
 }
 function makeSortActivity(recipe,items,instructions){
  const activity=C.makeActivity({id:C.uid(),level:recipe.level,title:types[recipe.type],template:'group-sort',collectionId:'generated-sort-'+recipe.type,sortRecipe:recipe,tags:['generated-sort'],instructions,sourceConceptIds:[...new Set(items.map(item=>item.sourceConceptId).filter(Boolean))],items});
  const check=C.compatibility('group-sort',activity);if(!check.ok)throw Error(check.reason);return activity;
 }
 function fromRecipe(recipe){
  if(recipe?.type==='facts')return F.fromRecipe(recipe);
  recipe={...recipe,family:recipe?.family||'topics'};
  if(recipe.type==='periods'&&recipe.level==='N5'){const group=name=>name==='Renaissance'?'Baroque':name;recipe={...recipe,groups:Array.isArray(recipe.groups)?[...new Set(recipe.groups.map(group))]:recipe.groups,cards:Array.isArray(recipe.cards)?recipe.cards.map(card=>({...card,group:group(card.group)})):recipe.cards};}
  if(recipe.type==='periods'&&recipe.level==='H'){const group=name=>['Medieval','Renaissance'].includes(name)?'Pre-Baroque':name;recipe={...recipe,groups:Array.isArray(recipe.groups)?[...new Set(recipe.groups.map(group))]:recipe.groups,cards:Array.isArray(recipe.cards)?recipe.cards.map(card=>({...card,group:group(card.group)})):recipe.cards};}
  if(recipe?.version!==D.version)throw Error('This sort uses an older source bank. Create a new shared link.');
  if(!availableTypes(recipe.level).includes(recipe.type))throw Error('This sort type is no longer available. Start a new Headings game.');
  if(!levels.includes(recipe.level)||!Array.isArray(recipe.cards)||recipe.cards.length<2||recipe.cards.length>40||!Array.isArray(recipe.groups)||recipe.groups.length<2||recipe.groups.length>6||new Set(recipe.groups).size!==recipe.groups.length)throw Error('Invalid sort setup.');
  if(recipe.type==='styles')return restoreStyles(recipe);
  const used=new Set();
  const items=recipe.cards.map((card,i)=>{
   if(!recipe.groups.includes(card.group)||used.has(card.key))throw Error('Invalid sort card.');used.add(card.key);
   let prompt,media,acceptedGroups,sourceConceptId;
   const concept=names.get(card.key);if(!concept||recipe.type==='elements'&&!inScope(concept,recipe.level,recipe.includeBelow))throw Error('Concept is outside this level.');
   prompt=concept.name;sourceConceptId=concept.id;
   if(recipe.type==='instruments'){
    const instrument=D.instrumentPhotos.find(row=>row.id===card.key);if(!instrument)throw Error('Choose an available orchestral instrument.');
    acceptedGroups=[instrument.family];media={type:'image',src:instrument.file,name:instrument.name+' photograph',sourceUrl:instrument.sourceUrl,credit:instrument.credit,license:instrument.license,licenseUrl:instrument.licenseUrl,adaptation:instrument.adaptation};
   }else if(recipe.type==='periods'){
    const row=D.musicalPeriods[recipe.level]?.cards.find(row=>row.id===card.key);if(!row)throw Error('Concept is outside this Musical Periods collection.');acceptedGroups=row.groups;
   }else acceptedGroups=concept.categories.filter(g=>recipe.groups.includes(g));
   if(!acceptedGroups.includes(card.group))throw Error('Sort card has an invalid answer group.');
   return {id:'sort-card-'+i,prompt,answer:prompt||media?.name||sourceConceptId,group:card.group,acceptedGroups,sourceConceptId,...(media?{media}:{})};
  });
  if(recipe.type==='instruments'&&(items.length!==D.instruments.length||recipe.groups.length!==4||!['Strings','Woodwind','Brass','Percussion'].every(group=>recipe.groups.includes(group))))throw Error('Instrument Families includes all available instruments in four families.');
  if(recipe.type==='periods'){const bank=D.musicalPeriods[recipe.level];if(items.length!==bank.roundSize||recipe.groups.length!==bank.groups.length||!bank.groups.every(g=>recipe.groups.includes(g)))throw Error('Musical Periods needs its complete round and period groups.');}
  if(recipe.groups.some(g=>!items.some(item=>item.group===g)))throw Error('Every sort group needs a card.');
  return makeSortActivity(recipe,items,recipe.type==='periods'?'Sort concepts by their strongest historical period associations. Some fit more than one period.':recipe.type==='instruments'?'Place each instrument in its family, then select Submit.':'Place each card in a matching group, then select Submit.');
 }
 function create({level='N3',type='elements',includeBelow=true,cardCount=12,shuffle=C.shuffle}={}){
  if(!levels.includes(level)||!Object.hasOwn(types,type))throw Error('Choose a valid sort level and type.');
  if(type==='facts')return F.create({level,shuffle});
  if(type==='styles'){
   const groups=[];
   const eligible=eligibleStyles(level);
   for(const group of prioritise(shuffle(eligible),group=>styleConceptForGroup(group)?.level===level)){
    if(styleFits(group,groups))groups.push(group);
    if(groups.length===4)break;
   }
   const cards=groups.flatMap(group=>shuffle(styles.get(group)).slice(0,3).map(({key})=>({key,group})));
   return fromRecipe({version:D.version,level,type,family:levelStylesFamily,includeBelow:true,groups:shuffle(groups),cards:shuffle(cards)});
  }
  const max=Math.max(5,Math.min(40,Math.floor(Number(cardCount)||12)));
  if(type==='instruments'){
   if(level!=='N5')throw Error('Instrument Families is available at National 5.');
   return fromRecipe({version:D.version,level,type,family:'orchestra',includeBelow:false,groups:['Strings','Woodwind','Brass','Percussion'],cards:shuffle(D.instruments.map(row=>({key:row.id,group:row.family})))});
  }
  if(type==='periods'){
   const bank=D.musicalPeriods[level];if(!bank)throw Error('Musical Periods is available at National 5, Higher and Advanced Higher.');
   const pool=prioritise(shuffle(bank.cards),card=>names.get(card.id)?.level===level),cards=[],seen=new Set();
   for(const id of bank.requiredCards||[]){const row=pool.find(row=>row.id===id);if(!row)throw Error('Missing required period concept.');seen.add(id);cards.push({key:id,group:row.groups[0]});}
   for(const group of bank.groups){if(cards.some(card=>card.group===group))continue;const row=pool.find(row=>!seen.has(row.id)&&row.groups[0]===group);if(!row)throw Error('Missing representative period concept.');seen.add(row.id);cards.push({key:row.id,group});}
   for(const row of pool){if(cards.length>=bank.roundSize)break;if(seen.has(row.id))continue;seen.add(row.id);cards.push({key:row.id,group:row.groups[0]});}
   return fromRecipe({version:D.version,level,type,family:'musical-periods',includeBelow:true,groups:bank.groups,cards:shuffle(cards)});
  }
  type='elements';
  let groups=[],cards=[],family='topics';
   const pool=prioritise(shuffle(D.concepts.filter(c=>c.categories.length&&inScope(c,level,includeBelow))),c=>c.level===level),seen=new Set();groups=elements.slice();
   for(const group of groups){const c=pool.find(c=>!seen.has(c.id)&&c.categories.includes(group));if(c){seen.add(c.id);cards.push({key:c.id,group});}}
   groups=groups.filter(g=>cards.some(c=>c.group===g));
   for(const c of pool){if(cards.length>=Math.max(max,groups.length))break;if(seen.has(c.id))continue;const allowed=c.categories.filter(g=>groups.includes(g));if(!allowed.length)continue;seen.add(c.id);cards.push({key:c.id,group:allowed.sort((a,b)=>cards.filter(c=>c.group===a).length-cards.filter(c=>c.group===b).length)[0]});}
  return fromRecipe({version:D.version,level,type,family,includeBelow:Boolean(includeBelow),groups,cards:shuffle(cards)});
 }
 return {types,elements,collections,factsEnabled,create,fromRecipe,availableTypes,data:D};
});
