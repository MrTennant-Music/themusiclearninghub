(() => {
  'use strict';
  const libraryPath = 'audio/concept-library/excerpts/';
  const $ = id => document.getElementById(id);
  const h = React.createElement;
  const levelKeys = {'National 3':'N3','National 4':'N4','National 5':'N5','Higher':'H','Advanced Higher':'AH'};
  const headerRoot=ReactDOM.createRoot($('library-header'));
  function renderHeader() {
    headerRoot.render(h(window.MLH.AppHeader, {
      icon:'app-icons/audio-concept-library-icon.svg?v=20261102-music-play', title:'Concept Audio Library',
      subtitle:'Browse audio examples of music concepts.',
      profileUsesSharedSettings:false, profileShowLabel:false,
      profileShareUrl:window.location.href,
    }));
  }
  renderHeader();
  const starPath='m12 3 2.8 5.7 6.3.9-4.5 4.4 1 6.3-5.6-3-5.6 3 1-6.3L2.9 9.6l6.3-.9z';
  const conceptsByPath = new Map();
  const excerptCollection = concept => conceptsByPath.get(concept.sharedExcerptsFrom) || concept;
  const favouriteKey = (concept, file) => concept.fileMeta?.[file]?.linkedPath || excerptCollection(concept).path + '/' + file;
  // A single recording can illustrate two concepts without sharing their entire collections.
  // Expand these links only in concept views so the combined lists contain the original once.
  function withLinkedExcerpts(concept) {
    if (!concept.linkedExcerpts?.length) return concept;
    const files = [...concept.files];
    const fileMeta = {...concept.fileMeta};
    for (const {libraryPath, title} of concept.linkedExcerpts) {
      const split = libraryPath.lastIndexOf('/');
      const source = conceptsByPath.get(libraryPath.slice(0, split));
      const filename = libraryPath.slice(split + 1);
      const metadata = source?.fileMeta?.[filename];
      if (!metadata) continue;
      const file = title ? title.replaceAll('/', '-') + '.m4a' : filename;
      if (fileMeta[file]) continue;
      files.push(file);
      fileMeta[file] = {...metadata, title: title || metadata.title, concepts: [conceptName(concept.concept)],
        linkedPath: libraryPath, originalFilename: file};
    }
    return {...concept, files, fileMeta};
  }
  let favourites=new Set();
  try {
    const stored=JSON.parse(window.localStorage.getItem('mlh-concept-audio-favourites') || '[]');
    if(Array.isArray(stored)) favourites=new Set(stored.filter(value=>typeof value==='string'));
  } catch {}
  // A shared list is a view of the sender's selection. Keep the recipient's
  // own stars available in the rest of the catalogue.
  let sharedFavourites=null;
  const visibleFavourites=()=>sharedFavourites && $('library-favourites').value==='favourites' ? sharedFavourites : favourites;
  try {
    const params=new URLSearchParams(window.location.search);
    const shared=JSON.parse(params.get('favourites') || 'null');
    if(params.get('show')==='favourites' && Array.isArray(shared) && shared.every(key=>typeof key==='string')) sharedFavourites=new Set(shared);
  } catch {}
  function FilterMenu({id, title: menuTitle, glyph}) {
    const [open,setOpen] = React.useState(false);
    const [value,setValue] = React.useState($(id).value);
    const anchor = React.useRef(null);
    React.useEffect(() => {
      const close = event => { if (!anchor.current?.contains(event.target)) setOpen(false); };
      const escapeMenu = event => { if(open && event.key==='Escape') {setOpen(false);anchor.current?.querySelector('button')?.focus();} };
      const sync = () => setValue($(id).value);
      document.addEventListener('pointerdown',close);
      document.addEventListener('keydown',escapeMenu);
      $(id).addEventListener('change',sync);
      return () => {document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',escapeMenu);$(id).removeEventListener('change',sync);};
    },[id,open]);
    const choose = next => {
      $(id).value=next;setValue(next);setOpen(false);
      const url=new URL(window.location.href);
      url.searchParams.set('level',levelKeys[next] || 'ALL');
      window.history.replaceState(null,'',url);
      $(id).dispatchEvent(new Event('input',{bubbles:true}));
      $(id).dispatchEvent(new Event('change',{bubbles:true}));
      anchor.current?.querySelector('button')?.focus();
    };
    const options = Array.from($(id).options);
    const label = options.find(option=>option.value===value)?.textContent || menuTitle;
    const keyFor = option => id==='library-level' ? levelKeys[option.value] || 'ALL' : option.value || 'ALL';
    const selectedKey = keyFor({value});
    const menuOptions = Object.fromEntries(options.map(option => [keyFor(option), {
      label:option.textContent,
      icon:id==='library-level' && option.value ? undefined : h('img',{src:`ui-icons/${option.value ? glyph : 'show-all'}.svg`,alt:'',className:'h-8 w-8 object-contain'}),
    }]));
    return h('div',{ref:anchor,className:'relative'},
      h(window.MLH.LevelButton,{activeLabel:label,activeLevel:selectedKey,icon:h('img',{src:`ui-icons/${value?'levels':'show-all'}.svg`,alt:'',className:'h-[26px] w-[28px] object-contain scale-[1.06]'}),dataMenuTrigger:true,onClick:()=>setOpen(!open)}),
      open && h(window.MLH.MenuPanel,{title:menuTitle,position:'left-0',dataMenuPanel:true},
        h(window.MLH.LevelMenu,{activeLevel:selectedKey,levels:menuOptions,updateUrl:false,
          onSelect:key=>choose(options.find(option=>keyFor(option)===key).value)})));
  }
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const title = filename => filename.replace(/^\d+\.\s*/, '').replace(/\.[^.]+$/, '');
  const conceptKey = value => value.toLocaleLowerCase().replace(/[^a-z0-9]/g,'');
  const dictionaryNames = new Map();
  for (const concept of window.MUSIC_CONCEPTS.concepts) {
    const key = conceptKey(concept.name);
    if (!dictionaryNames.has(key)) dictionaryNames.set(key,concept.name);
  }
  for (const concept of window.MUSIC_CONCEPTS.concepts) {
    for (const alias of concept.aliases) {
      const key = conceptKey(alias);
      if (!dictionaryNames.has(key)) dictionaryNames.set(key,concept.name);
    }
  }
  const conceptName = value => dictionaryNames.get(conceptKey(value)) || value;
  function conceptSubtitle(value) {
    if (dictionaryNames.has(conceptKey(value))) return conceptName(value);
    const items=[];
    let start=0, depth=0;
    for (let index=0;index<value.length;index++) {
      if (value[index]==='(') depth++;
      if (value[index]===')') depth--;
      if (value[index]===',' && depth===0 && !/^\s*\d/.test(value.slice(index+1))) {
        items.push(value.slice(start,index).trim());start=index+1;
      }
    }
    items.push(value.slice(start).trim());
    return items.map(item=>conceptName(item).replace(/^([34]|Three|Four) Beats [Ii]n [Tt]he Bar$/, (_,beats)=>`${beats} beats in the bar`)).join(', ');
  }
  const isExample = filename => /^(?:(?:[34] Beats in the Bar|Multiple Concepts) - )?Example(?: \(\d+\))?(?: - |$)/i.test(title(filename));
  const originalFilename = (concept, file) => concept.fileMeta?.[file]?.originalFilename || file;
  const isMultiConceptExcerpt = (concept, file) =>
    concept.category==='Multiple Concepts' || new Set(concept.fileMeta?.[file]?.concepts).size>1;
  const savedExcerptKey = (concept,file) => 'source:' + favouriteKey(concept,originalFilename(excerptCollection(concept),file));
  const movementLabel = value => value.replace(/\bmvt\./gi, 'm.');
  function excerptHeading(value, concept, metadata) {
    const rawHeading=movementLabel(value);
    const numbered=rawHeading.match(/^(.+?)\s+(\d{2})$/);
    if (!numbered || /[-–—−]$/.test(numbered[1])) return {heading:rawHeading,rawHeading};
    const [, label, number]=numbered;
    const key=conceptKey(label);
    const isConceptName=dictionaryNames.has(key) || conceptKey(concept.concept)===key ||
      (Array.isArray(metadata?.concepts) && metadata.concepts.some(name=>conceptKey(name)===key));
    return {heading:isConceptName ? `${label} – ${number}` : rawHeading,rawHeading};
  }
  function excerptInfo(filename, concept) {
    const originalConcept=excerptCollection(concept);
    const metadata=originalConcept.fileMeta?.[filename];
    const sourceName=originalFilename(originalConcept,filename);
    const examples=()=>originalConcept.files.filter(file=>isExample(originalFilename(originalConcept,file)));
    const beatCount=title(sourceName).match(/^([234]) Beats in the Bar - /i)?.[1];
    const beatCountLabel = metadata?.beatCountLabel || (beatCount ? `${beatCount} beats in the bar` : '');
    const displayConcepts = values => concept.sharedExcerptsFrom ? conceptName(concept.concept) : values.map(value =>
      beatCountLabel && /^2, 3 or 4 beats in the bar$/i.test(value) ? beatCountLabel : value
    ).join(', ');
    if (metadata && Array.isArray(metadata.concepts) && typeof metadata.title==='string') {
      const heading=metadata.title==='Example' ? `Unnamed ${examples().indexOf(filename)+1}` : metadata.title;
      return {...excerptHeading(heading,originalConcept,metadata),artist:metadata.artist || '',musicalTitle:metadata.musicalTitle,artwork:metadata.artwork,recordingPerformer:metadata.originalArtistCredit ? metadata.performer : '',subtitle:displayConcepts(metadata.concepts)};
    }
    let name=title(sourceName), subtitle=concept.concept;
    const beat=name.match(/^([234] Beats in the Bar) - /i);
    if (beat) { subtitle=beat[1]; name=name.slice(beat[0].length); }
    if (concept.concept==='Multiple Concepts') {
      name=name.replace(/^Multiple Concepts - /,'');
      const parts=name.split(' - ');
      const start=parts[0]==='Example' ? 1 : 2;
      let boundary=parts.findIndex((part,index)=>index>=start && concepts.some(c=>part===c.concept || part.startsWith(c.concept+',') || c.concept.startsWith(part+' - ')));
      if (boundary<0) boundary=parts.length-1;
      if (boundary>0) { subtitle=parts.slice(boundary).join(' - '); name=parts.slice(0,boundary).join(' - '); }
    } else if (name.endsWith(originalConcept.concept)) {
      name=name.slice(0,-originalConcept.concept.length).replace(/\s*-\s*$/,'').trim();
    }
    const parts=name.split(' - ');
    let heading=parts.length>1 ? parts.slice(1).join(' - ') : name;
    const artist=!isExample(sourceName) && parts.length>1 && !/^Piano Demonstrations?$/i.test(parts[0]) ? parts[0] : '';
    if (isExample(sourceName)) {
      heading=`Unnamed ${examples().indexOf(filename)+1}`;
    }
    return {...excerptHeading(heading || 'Example',originalConcept,metadata), artist, artwork:metadata?.artwork, subtitle:Array.isArray(metadata?.concepts) ? displayConcepts(metadata.concepts) : conceptSubtitle(subtitle)};
  }
  // These credits name the source musical rather than a recording artist.
  const musicalCredits = new Set([
    '& Juliet', '42nd Street', 'Aladdin', 'All Shook Up', 'Annie',
    'Beauty And The Beast', 'Billy Elliot', 'Carousel', 'Cats', 'Chicago', 'Company', 'Elf',
    'Fiddler on the Roof', 'Finian’s Rainbow', 'Frozen', 'Grease', 'Guys And Dolls',
    'Gypsy', 'Hairspray', 'Hamilton', 'Heathers', 'Jesus Christ Superstar',
    'Kiss of the Spider Woman', 'Legally Blonde', 'Legally Blonde The Musical',
    'Les Miserables', 'Les Misérables', 'Little Shop Of Horrors', 'Made In Dagenham', 'Mamma Mia!',
    'Mary Poppins Returns', 'Me And My Girl', 'Miss Saigon', "Monty Python's Spamalot",
    'My Fair Lady', 'Oliver!', 'Pippin', 'Puttin’ On The Ritz', 'Rent',
    'School Of Rock', 'Selections From Carousel', 'Shrek', 'Sister Act', 'Six',
    'Sweeney Todd', 'Tangled', 'The Lion King', 'The Phantom Of The Opera',
    'The Rink', 'The Sound Of Music', 'The Wizard Of Oz', 'West Side Story', 'Wicked',
  ].map(name=>name.toLocaleLowerCase()));
  const unattributedCredits = new Set([
    '-', '–', '—', 'anonymous', '[anonymous]', 'demo', 'uncredited', 'unknown', 'various artists',
    'acoustic guitar magazine',
    'family guy', 'nonesuch explorer series', 'smooth baritone voice',
    "it's raining men", 'theme from mission impossible', 'twinkle twinkle little star',
  ]);
  function isUnattributedArtist(artist) {
    const credit = artist.trim().toLocaleLowerCase();
    return !credit || unattributedCredits.has(credit) ||
      /\bdemonstrations?$/.test(credit) || /^trill example \d+$/.test(credit);
  }
  function publicSearchText(value) {
    return String(value || '').replace(/\bPiano demonstrations?\b/gi,' ');
  }
  function artistLabel({artist, musicalTitle, recordingPerformer}, linkArtist) {
    if (!musicalTitle && /^(?:anonymous|\[anonymous\])$/i.test(artist.trim())) return '<span class="library-artist-credit">Anonymous</span>';
    if (isUnattributedArtist(artist) && !musicalTitle) return '–';
    const credit = `${musicalTitle || musicalCredits.has(artist.toLocaleLowerCase()) ? '<em>From</em> ' : ''}${escape(musicalTitle || artist)}`;
    const performerNote = recordingPerformer ? ` title="Performed by ${escape(recordingPerformer)}"` : '';
    if (!linkArtist || artist.trim().toLocaleLowerCase() === 'traditional') {
      return `<span class="library-artist-credit"${performerNote}>${credit}</span>`;
    }
    return `<a class="library-artist-link library-artist-credit" href="?artist=${encodeURIComponent(artist)}" data-library-artist="${escape(artist)}"${performerNote}>${credit}</a>`;
  }
  const theatrePosters = new Map(Object.entries(window.CONCEPT_AUDIO_ARTWORK?.artists || {})
    .filter(([, artwork]) => artwork.kind === 'poster')
    .map(([name, artwork]) => [name.toLocaleLowerCase(), artwork]));
  function excerptArtwork(artist, musicalTitle) {
    if (musicalTitle) return theatrePosters.get(musicalTitle.toLocaleLowerCase());
    return window.CONCEPT_AUDIO_ARTWORK?.artists[artist];
  }
  function isDemonstration(filename, artist) {
    const fileCredit = title(filename)
      .replace(/^(?:[234] Beats in the Bar|Multiple Concepts) - /i, '')
      .split(' - ', 1)[0];
    return /\b(?:demo|demonstrations?)\b/i.test(artist) ||
      (!artist.trim() && /\b(?:demo|demonstrations?)$/i.test(fileCredit));
  }
  function usesQuaverArtwork(filename, heading, artist) {
    const credit = artist.trim();
    return (isExample(filename) && /^Unnamed \d+$/.test(heading)) || !credit ||
      /^\[?(?:anonymous|traditional|unknown|uncredited)\]?$/i.test(credit) ||
      /\bexample\s*\(?\d+\)?$/i.test(credit);
  }
  const quaverArtwork = 'ui-icons/assessment-cover-quavers.svg';
  const scottishFlag = {src:'ui-icons/scotland-flag.svg',kind:'flag',alt:'Flag of Scotland'};
  const indianFlag = {src:'ui-icons/india-flag.svg',kind:'flag',alt:'Flag of India'};
  const latinAmericanFlagMap = {
    src: 'music-dictionary/concept-photos/latin-america-flag-map.png',
    kind: 'flag',
    alt: 'Map of Latin America showing national flags',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Flag_map_of_Latin_America.svg',
    credit: 'Flag map of Latin America by Henrykez via Wikimedia Commons',
    license: 'CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)',
  };
  const plainchantArtwork = {
    src: './music-dictionary/concept-photos/ave-maris-stella-manuscript.jpg',
    alt: 'Opening lines of Ave maris stella in a Latin manuscript',
    sourceUrl: 'https://openn.library.upenn.edu/Data/0023/html/lewis_t112.html',
    credit: 'Free Library of Philadelphia, Lewis T112, via OPenn',
    license: 'Public Domain Mark 1.0',
    position: '50% 50%',
  };
  const unavailableArtwork = new Set();
  const instrumentKey = name => conceptKey(name.normalize('NFD').replace(/\p{Diacritic}/gu, ''));
  const instrumentIllustrations = new Map(Object.entries(window.LIBRARY_INSTRUMENT_ARTWORK || {})
    .map(([name, artwork]) => [instrumentKey(name), artwork]));
  function instrumentSubject(name) {
    const key = instrumentKey(conceptName(name));
    const subject = key === 'fiddle' ? 'violin' : key;
    return instrumentIllustrations.has(subject) ? subject : undefined;
  }
  function excerptInstrumentSubject(filename, concept) {
    const metadata = concept.fileMeta?.[filename];
    const subject = instrumentSubject(metadata?.instrumentArtwork || concept.concept);
    if (subject) return subject;
    const subjects = new Set((metadata?.concepts || [])
      .map(instrumentSubject).filter(Boolean));
    return subjects.size === 1 ? subjects.values().next().value : undefined;
  }
  function instrumentArtwork(subject) {
    const artwork = instrumentIllustrations.get(subject);
    return artwork?.src && !unavailableArtwork.has(artwork.src) ? artwork : null;
  }
  const artworkCreditText = artwork => [artwork?.credit, artwork?.license].filter(Boolean).join(' · ');
  function resolvedArtwork(filename, concept, info) {
    const {heading,artist,musicalTitle,artwork:trackArtwork}=info;
    const hasTrackArtwork = trackArtwork?.src && ['portrait','photo','poster','flag','illustration'].includes(trackArtwork.kind);
    const sourceName=originalFilename(concept,filename);
    const quaver = isDemonstration(sourceName,artist) ||
      (isUnattributedArtist(artist) && !musicalTitle) ||
      (!trackArtwork?.dictionaryOverride && usesQuaverArtwork(sourceName,heading,artist));
    // A recording or artist image takes precedence over regional fallback artwork.
    const creditedArtwork = !quaver && excerptArtwork(artist,musicalTitle);
    let artwork;
    if (hasTrackArtwork && trackArtwork.kind !== 'flag' && (trackArtwork.dictionaryOverride || !quaver)) {
      artwork = trackArtwork;
    } else if (creditedArtwork?.src) {
      artwork = creditedArtwork;
    } else if (concept.concept === 'Mouth Music' || concept.path === '03. National 5/01. Styles/Waulking Song' ||
      (concept.concept === 'Bothy Ballad' && artist.trim().toLowerCase() !== 'jimmy macbeath') ||
      (concept.path === '03. National 5/01. Styles/Pibroch' && artist.trim().toLowerCase() !== 'jim mcgillivray')) {
      artwork = scottishFlag;
    } else if (concept.path === '03. National 5/01. Styles/Indian') {
      if (!/^Unnamed \d+$/.test(heading)) artwork = indianFlag;
    } else if (concept.path === '01. National 3/01. Styles/Latin American' && /^Unnamed \d+$/.test(heading)) {
      artwork = latinAmericanFlagMap;
    } else if (concept.path === '04. Higher/01. Styles/Plainchant' ||
      (concept.path === '04. Higher/06. Multiple Concepts' && heading === 'Dies irae')) {
      artwork = plainchantArtwork;
    } else if (hasTrackArtwork && (concept.concept === 'Gaelic Psalm' ||
      (['flag', 'photo', 'portrait'].includes(trackArtwork.kind) && trackArtwork.dictionaryOverride))) {
      artwork = trackArtwork;
    } else if (trackArtwork?.kind !== 'placeholder') {
      if (!quaver) {
        artwork = hasTrackArtwork ? trackArtwork : creditedArtwork;
        if (!artwork?.src && concept.concept === 'Scottish') artwork = scottishFlag;
      }
      if (!artwork?.src) artwork = concept.fallbackArtwork;
    }
    return artwork?.src && artwork.src !== quaverArtwork && !unavailableArtwork.has(artwork.src) ? artwork : null;
  }
  function matchesMetadataFilter(filter, filename, concept, info) {
    if (filter==='image') return !resolvedArtwork(filename,concept,info);
    if (filter==='artist') {
      const credit=info.artist.trim();
      const intentionallyUncredited=/^(?:\[?anonymous\]?|demo)$|\bdemonstrations?$/i.test(credit);
      return !info.musicalTitle && !intentionallyUncredited && isUnattributedArtist(credit);
    }
    if (filter==='title') return /^Unnamed(?:\s+\d+)?$/i.test(info.heading.trim());
    return true;
  }
  function excerptLabel(filename, concept, info, showFavourite) {
    const {heading,subtitle,artist,musicalTitle}=info;
    const primaryArtwork = resolvedArtwork(filename,concept,info);
    const subject = excerptInstrumentSubject(filename,concept);
    const useScottishFlag = concept.path === '01. National 3/05. Timbre/Scottish Dance Band';
    const placeholder = useScottishFlag ? scottishFlag : instrumentArtwork(subject);
    const artwork = primaryArtwork || placeholder;
    const poster = artwork?.kind === 'poster';
    const alt = artwork ? artwork.alt || (poster ? 'Poster for ' : 'Artwork for ') + (musicalTitle || artwork.subject || artist) : '';
    const containArtwork = (!primaryArtwork && placeholder) || poster || artwork?.kind === 'flag' || artwork?.fit === 'contain';
    const fallbackAttribute = primaryArtwork && placeholder
      ? useScottishFlag ? ' data-scottish-flag-fallback' : ` data-instrument-artwork="${escape(subject)}"`
      : '';
    const image = `<img class="library-artwork${artwork?.src ? '' : ' library-artwork-placeholder'}${containArtwork ? ' library-artwork-poster' : ''}" src="${escape(artwork?.src || quaverArtwork)}" alt="${escape(alt)}" loading="lazy" decoding="async" data-library-artwork${fallbackAttribute} style="object-position:${escape(artwork?.position || '50% 35%')}" />`;
    const credit = artworkCreditText(artwork);
    const key = favouriteKey(concept,filename);
    const {duration,trim} = concept.fileMeta?.[filename] || {};
    const play = `<button type="button" class="library-artwork-play" id="preview-play-${escape(encodeURIComponent(key))}"
      data-preview-excerpt="${escape(key)}" data-preview-src="${escape(fileUrl(concept,filename))}"
      data-preview-start="${trim?.startSeconds ?? 0}" data-preview-end="${trim?.endSeconds ?? ''}"
      data-preview-duration="${duration}" aria-label="Play ${escape(heading || 'Example')}"></button>`;
    const imageCell = `<span class="library-artwork-wrap"${credit ? ` title="${escape(credit)}"` : ''}>${image}${play}</span>`;
    const saved=visibleFavourites().has(savedExcerptKey(concept,filename));
    const star=`<button type="button" class="library-favourite" data-favourite-key="${escape(savedExcerptKey(concept,filename))}" aria-pressed="${saved}" aria-label="${escape((saved?'Remove ':'Add ')+heading+(saved?' from':' to')+' favourites')}" title="${saved?'Remove from favourites':'Add to favourites'}"><svg viewBox="0 0 24 24" width="22" height="22" fill="${saved?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="${starPath}"/></svg></button>`;
    const titleButton = `<button type="button" class="library-excerpt-title" aria-label="Play ${escape(heading || 'Example')}">${escape(heading || 'Example')}</button>`;
    return `<div class="library-excerpt-heading">${imageCell}<span class="library-excerpt-label">${titleButton}<span class="library-excerpt-detail"><span class="library-excerpt-concepts">${escape(subtitle)}</span></span></span>${showFavourite ? star : ''}</div>`;
  }
  const fileUrl = (concept, file) => {
    const relative = favouriteKey(concept,file).split('/').map(encodeURIComponent).join('/');
    return new URL(libraryPath + relative, window.location.href).href;
  };
  const previewAudio = $('library-preview-audio');
  const playerControls = $('library-player-controls');
  const scrubber = $('library-scrubber');
  const seek = $('library-seek');
  const elapsedLabel = $('library-elapsed');
  const totalLabel = $('library-total');
  const waves = $('library-playing-waves');
  const playbackStatus = $('library-playback-status');
  let playingExcerpt = '';
  let playRequest = 0;
  let listTrim, previewLoad, localSource;
  function stopAtTrimEnd(player, selectedTrim, onEnd, onFrame) {
    let frame;
    function enforceEnd() {
      const end=selectedTrim()?.endSeconds;
      // Seeking also fires timeupdate. Never seek again after the cut has stopped.
      if(!player.paused && Number.isFinite(end) && player.currentTime>=end) {
        player.pause();
        if(player.currentTime>end) player.currentTime=end;
        onEnd?.();
      }
    }
    function checkFrame() {
      enforceEnd();
      if(player.paused) return;
      onFrame?.();
      if(onFrame || Number.isFinite(selectedTrim()?.endSeconds)) frame=requestAnimationFrame(checkFrame);
    }
    player.addEventListener('play',()=>{
      cancelAnimationFrame(frame);
      checkFrame();
    });
    player.addEventListener('pause',()=>cancelAnimationFrame(frame));
    player.addEventListener('timeupdate',enforceEnd);
  }
  stopAtTrimEnd(previewAudio,()=>listTrim,stopListPreview,updateProgress);
  const activeButton = () => playingExcerpt && $('preview-play-'+encodeURIComponent(playingExcerpt));
  const previewTitle = button => button.closest('tr').querySelector('.library-excerpt-title').textContent;

  function updatePlayButton(playing = !previewAudio.paused && !previewAudio.ended) {
    const button=activeButton();
    if(!button) return;
    const label=playing ? 'Pause' : 'Play';
    const description=label+' '+previewTitle(button);
    button.classList.toggle('is-playing',playing);
    button.setAttribute('aria-label',description);
    const row=button.closest('tr');
    row.querySelector('.library-excerpt-title').setAttribute('aria-label',description);
    const review=row.querySelector('.library-play');
    if(review) {
      review.textContent=label;
      review.setAttribute('aria-label',description);
    }
  }
  function updateProgress() {
    if(!listTrim) return;
    const length=Number(seek.max);
    const elapsed=seek.disabled ? 0 : Math.min(length,Math.max(0,previewAudio.currentTime-listTrim.startSeconds));
    if(seek.valueAsNumber!==elapsed) seek.value=String(elapsed);
    seek.style.setProperty('--played',(length ? 100*elapsed/length : 0)+'%');
    const now=durationLabel(Math.floor(elapsed));
    if(elapsedLabel.textContent!==now || !seek.hasAttribute('aria-valuetext')) {
      elapsedLabel.textContent=now;
      seek.setAttribute('aria-valuetext',now+' of '+totalLabel.textContent);
    }
  }
  function updateScrubber() {
    if(!listTrim) return;
    const {startSeconds,endSeconds,duration}=listTrim;
    const ready=previewAudio.readyState>=1 && Number.isFinite(previewAudio.duration);
    const end=Math.min(endSeconds ?? Infinity, ready ? previewAudio.duration : duration);
    const length=Number.isFinite(end) ? Math.max(0,end-startSeconds) : 0;
    seek.disabled=!ready || !length;
    seek.max=String(length);
    totalLabel.textContent=durationLabel(length);
    seek.removeAttribute('aria-valuetext');
    updateProgress();
  }
  // Move the same controls into the current row, including after a sort or search.
  function showScrubber() {
    const button=activeButton();
    if(!button) return;
    const heading=button.closest('.library-excerpt-heading');
    heading.classList.add('library-player-open');
    button.append(waves);
    heading.querySelector('.library-excerpt-detail').append(scrubber);
    seek.setAttribute('aria-label','Seek in '+previewTitle(button));
    updatePlayButton();
    updateScrubber();
  }
  function stopListPreview() {
    ++playRequest;
    previewLoad?.abort();
    previewLoad=null;
    const button=activeButton();
    if(button) {
      if(scrubber.contains(document.activeElement)) button.focus({preventScroll:true});
      updatePlayButton(false);
      button.closest('.library-excerpt-heading').classList.remove('library-player-open');
    }
    playerControls.append(scrubber,waves);
    playingExcerpt='';
    listTrim=null;
    const release=localSource;
    localSource=null;
    void window.MLH.fadeOutAudio(previewAudio).then(()=>{
      if(!playingExcerpt && previewAudio.hasAttribute('src')) {
        previewAudio.removeAttribute('src');
        previewAudio.load();
      }
      if(release) URL.revokeObjectURL(release);
    });
  }
  function playbackFailed() {
    const button=activeButton();
    if(!button) return;
    playbackStatus.textContent='Could not play '+previewTitle(button)+'.';
    playbackStatus.hidden=false;
    stopListPreview();
  }
  async function togglePreview(button) {
    const {previewExcerpt,previewSrc,previewStart,previewEnd,previewDuration}=button.dataset;
    const change=previewExcerpt!==playingExcerpt;
    playbackStatus.hidden=true;
    if(change && playingExcerpt) stopListPreview();
    const request=++playRequest;
    if(!change && previewLoad) {
      stopListPreview();
      return;
    }
    if(!change && button.classList.contains('is-playing')) {
      updatePlayButton(false);
      void window.MLH.fadeOutAudio(previewAudio);
      return;
    }
    await window.MLH.waitForAudioFade(previewAudio);
    if(request!==playRequest || !$(button.id)) return;
    try {
      if(change) {
        playingExcerpt=previewExcerpt;
        listTrim={startSeconds:Number(previewStart),endSeconds:previewEnd ? Number(previewEnd) : null,duration:Number(previewDuration)};
        showScrubber();
        let source=previewSrc;
        // The local static server can serve a whole M4A without supporting range requests.
        if(localLibrary) {
          previewLoad=new AbortController();
          const response=await fetch(source,{signal:previewLoad.signal});
          if(!response.ok) throw Error();
          const blob=await response.blob();
          if(request!==playRequest) return;
          previewLoad=null;
          source=localSource=URL.createObjectURL(blob);
        }
        previewAudio.src=source;
      }
      if(change || previewAudio.ended || previewAudio.currentTime<listTrim.startSeconds ||
         (listTrim.endSeconds!==null && previewAudio.currentTime>=listTrim.endSeconds)) {
        previewAudio.currentTime=listTrim.startSeconds;
      }
      await previewAudio.play();
    } catch {
      if(request===playRequest) playbackFailed();
    }
  }
  function playbackCell(item, preview) {
    if(!preview) {
      return `<a class="library-download" href="${escape(fileUrl(item.concept,item.file))}" download="${escape(item.file)}" aria-label="${escape('Download '+item.info.heading)}"><img src="ui-icons/audio-library-download.svg" alt="" aria-hidden="true" /></a>`;
    }
    return `<button class="library-button library-play" type="button" aria-label="${escape('Play '+item.info.heading)}">Play</button>`;
  }
  const localLibrary = ['127.0.0.1', 'localhost'].includes(window.location.hostname);
  const libraryEditorUrl='http://127.0.0.1:8766/library-review';
  const renameDialog=$('library-rename-dialog');
  const renameForm=$('library-rename-form');
  const trimAudio=$('library-trim-audio');
  const timing=window.MusicConceptAudioTiming;
  const trimControls=['library-trim-set-start','library-trim-set-end','library-trim-preview'].map($);
  let renamingExcerpt;
  let trimLoad, trimSource, previewCut;
  stopAtTrimEnd(trimAudio,()=>previewCut);

  function readTrim() {
    const {trimStart,trimEnd}=renameForm.elements;
    const cut=timing.normalize(timing.parse(trimStart.value),timing.parse(trimEnd.value,true));
    const duration=Number.isFinite(trimAudio.duration) ? trimAudio.duration : renamingExcerpt.concept.fileMeta[renamingExcerpt.file].duration;
    if(Number.isFinite(duration) && (cut.startSeconds>=duration || cut.endSeconds>duration+0.001)) {
      throw Error('The cut must be within the original recording.');
    }
    return cut;
  }
  function trimMessage(message) {
    const error=$('library-rename-error');
    error.textContent=message;
    error.hidden=!message;
  }
  function clearTrimAudio() {
    trimLoad?.abort();
    trimLoad=null;
    previewCut=null;
    if(!trimSource) return;
    const source=trimSource;
    trimSource=null;
    window.MLH.fadeOutAudio(trimAudio).then(()=>{
      if(trimAudio.getAttribute('src')===source) {
        trimAudio.removeAttribute('src');
        trimAudio.load();
      }
      URL.revokeObjectURL(source);
    });
  }
  async function loadTrimAudio(excerpt) {
    clearTrimAudio();
    const controller=new AbortController();
    trimLoad=controller;
    trimControls.forEach(button=>{button.disabled=true;});
    try {
      const response=await fetch(fileUrl(excerpt.concept,excerpt.file),{signal:controller.signal});
      if(!response.ok) throw Error();
      const blob=await response.blob();
      await window.MLH.waitForAudioFade(trimAudio);
      if(controller.signal.aborted) return;
      trimSource=URL.createObjectURL(blob);
      trimAudio.src=trimSource;
      trimAudio.load();
    } catch {
      if(!controller.signal.aborted) trimMessage('The original audio could not be loaded.');
    }
  }
  // Sorting and searching replace the rows while a local save can still be pending.
  const pendingReviews=new Map();
  const reviewed=status=>status==='checked' || status==='verified';
  function setReviewPending({concept,file},pending) {
    const key=encodeURIComponent(favouriteKey(concept,file));
    if(pending) pendingReviews.set(key,pending);
    else pendingReviews.delete(key);
    const row=$('library-edit-'+key)?.closest('tr');
    if(!row) return;
    row.querySelectorAll('[data-review-check],[data-review-action]').forEach(control=>{control.disabled=Boolean(pending);});
    row.querySelector('[data-review-check]').checked=reviewed(pending?.status ?? concept.fileMeta[file]?.reviewStatus);
  }
  function reviewCells(item) {
    const key=encodeURIComponent(favouriteKey(item.concept,item.file));
    const pending=pendingReviews.get(key);
    const disabled=pending ? ' disabled' : '';
    const heading=escape(item.info.heading);
    return `<td class="library-review-cell library-review-mark"><input type="checkbox" data-review-check aria-label="Reviewed ${heading}"${reviewed(pending?.status ?? item.reviewStatus) ? ' checked' : ''}${disabled} /></td><td class="library-review-cell"><div class="library-row-actions">
      <button type="button" class="library-button" id="library-edit-${escape(key)}" data-review-action="rename" aria-label="Edit ${heading}"${disabled}>Edit</button>
      <button type="button" class="library-button library-review-delete" data-review-action="delete" aria-label="Delete ${heading}"${disabled}>Delete</button>
    </div></td>`;
  }
  function reviewedExcerpt(row) {
    const {reviewPath,reviewFile}=row.dataset;
    const concept=excerptCollection(conceptsByPath.get(reviewPath));
    return {concept,file:reviewFile,info:excerptInfo(reviewFile,concept)};
  }
  async function saveReview(excerpt, change) {
    const {concept,file}=excerpt;
    let response;
    try {
      response=await fetch(libraryEditorUrl,{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({path:concept.path,file,originalFilename:originalFilename(concept,file),...change}),
      });
    } catch {
      throw Error('The local Audio Library editor is unavailable.');
    }
    const result=await response.json();
    if(!response.ok) throw Error(result.error || 'The change could not be saved.');
    if(result.concept) {
      Object.assign(concept,result.concept);
    } else if(change.action==='delete') {
      concept.files=concept.files.filter(entry=>entry!==file);
      delete concept.fileMeta[file];
    } else {
      concept.fileMeta[file]=result.metadata;
    }
  }
  let catalogueScrollPosition=0;
  let catalogueQuery='';
  const sharedSort=new URLSearchParams(window.location.search);
  const metadataFilter=$('library-metadata-filter');
  metadataFilter.value=sharedSort.get('missing') || '';
  let excerptSort={key:['name','artist','duration','size','level'].includes(sharedSort.get('sort')) ? sharedSort.get('sort') : 'name',direction:sharedSort.get('direction')==='-1' ? -1 : 1};
  const durationLabel = seconds => Number.isFinite(seconds) ? `${Math.floor(Math.round(seconds)/60)}:${String(Math.round(seconds)%60).padStart(2,'0')}` : '–';
  const sizeLabel = bytes => Number.isFinite(bytes) ? bytes>=1000000 ? `${(bytes/1000000).toFixed(2)} MB` : `${(bytes/1000).toFixed(1)} KB` : '–';
  const countLabel = (count,singular) => `${count.toLocaleString()} ${singular}${count===1 ? '' : 's'}`;
  let concepts = [], selectedPath = new URLSearchParams(window.location.search).get('concept');
  let selectedArtist = new URLSearchParams(window.location.search).get('artist') || '';
  const detailHistory=[];
  let favouritesReturnView=null;
  const sameArtist = (a,b) => a.trim().toLocaleLowerCase()===b.trim().toLocaleLowerCase();
  function currentView() {
    return {path:selectedPath,artist:selectedArtist,level:$('library-level').value,query:$('library-search').value,
      show:$('library-favourites').value,sort:excerptSort,scroll:window.scrollY};
  }
  function restoreView(view) {
    selectedPath=view?.path || null;
    selectedArtist=view?.artist || '';
    $('library-level').value=view?.level || '';
    $('library-search').value=view?.query || '';
    $('library-favourites').value=view?.show || '';
    excerptSort=view?.sort || {key:'name',direction:1};
    render();
    window.scrollTo({top:view?.scroll || 0,behavior:'instant'});
  }
  function searchTerms(value) {
    // Keep commas inside recognised names, such as Simple time (2/4, 3/4 and 4/4).
    return value.split('+').flatMap(group=>{
      const parts=group.split(',').map(part=>part.trim());
      const terms=[];
      for(let start=0;start<parts.length;) {
        let end=parts.length;
        while(end>start+1 && !dictionaryNames.has(conceptKey(parts.slice(start,end).join(', ')))) end--;
        const term=parts.slice(start,end).join(', ');
        if(term) terms.push(term);
        start=end;
      }
      return terms;
    });
  }
  function render() {
    const query = $('library-search').value.trim().toLocaleLowerCase();
    const level = $('library-level').value;
    $('library-level').dispatchEvent?.(new Event('change'));
    const detailView=Boolean(selectedPath || selectedArtist);
    if(detailView) $('library-favourites').value='';
    const favouritesOnly=$('library-favourites').value==='favourites';
    $('library-favourites-button').hidden=detailView;
    $('library-favourites-button').setAttribute('aria-pressed',String(favouritesOnly));
    const favouritesSelected=favouritesOnly && !selectedPath && !selectedArtist;
    const artistSelected=Boolean(selectedArtist && !selectedPath);
    const multipleSelected=selectedPath==='multiple-concepts';
    const allExcerptsSelected=selectedPath==='all-excerpts';
    const reviewMode=allExcerptsSelected && localLibrary;
    const missing=allExcerptsSelected ? metadataFilter.value : '';
    $('library-metadata-controls').hidden=!allExcerptsSelected;
    const combinedList=allExcerptsSelected || multipleSelected || artistSelected || favouritesSelected;
    const filterByConceptCount=multipleSelected || !combinedList;
    const terms=searchTerms(query);
    const matches = concepts.filter(c =>
      (!level || c.level===level) &&
      (!selectedPath || allExcerptsSelected || multipleSelected || c.path===selectedPath) &&
      (combinedList || c.category!=='Multiple Concepts')
    ).map(item => {
      const c = combinedList ? item : withLinkedExcerpts(item);
      const conceptMatches = !multipleSelected && `${c.concept} ${c.level} ${c.category}`.toLocaleLowerCase().includes(query);
      const collection=excerptCollection(c);
      const visibleFiles=collection.files.filter(f=>{
        const showInConcept = !multipleSelected && collection.fileMeta?.[f]?.showInConcept === true;
        if(filterByConceptCount && !showInConcept && isMultiConceptExcerpt(collection,f)!==multipleSelected) return false;
        if(favouritesOnly && !visibleFavourites().has(savedExcerptKey(c,f))) return false;
        if(selectedArtist && !sameArtist(excerptInfo(f,c).artist,selectedArtist)) return false;
        if(missing && !matchesMetadataFilter(missing,f,c,excerptInfo(f,c))) return false;
        return true;
      });
      const files = !query || conceptMatches ? visibleFiles : visibleFiles.filter(f => {
        const info=excerptInfo(f,c);
        const text=[/^Unnamed \d+$/.test(title(f)) ? '' : title(f),info.rawHeading,info.heading,isUnattributedArtist(info.artist) ? '' : info.artist,info.musicalTitle,info.subtitle].map(publicSearchText).join(' ').toLocaleLowerCase();
        if(!multipleSelected) return text.includes(query);
        const tags=new Set((collection.fileMeta?.[f]?.concepts || []).map(name=>conceptKey(conceptName(name))));
        return terms.every(term=>dictionaryNames.has(conceptKey(term)) ? tags.has(conceptKey(conceptName(term))) : text.includes(term));
      });
      return {...c, files, fileMeta:collection.fileMeta, conceptMatches};
    }).filter(c => (!(selectedArtist || favouritesOnly) || selectedPath || c.files.length) && (multipleSelected || c.path===selectedPath || !query || c.conceptMatches || c.files.length));
    matches.sort((a,b) => (!level ? Object.keys(levelKeys).indexOf(a.level)-Object.keys(levelKeys).indexOf(b.level) : 0) || conceptName(a.concept).localeCompare(conceptName(b.concept)) || a.path.localeCompare(b.path));
    let selected = matches.find(c => c.path===selectedPath);
    const matchingExcerpts=new Map();
    for(const concept of matches) {
      for(const file of concept.files) {
        const key=favouriteKey(concept,file);
        if(!matchingExcerpts.has(key) || !concept.sharedExcerptsFrom) matchingExcerpts.set(key,{concept,file});
      }
    }
    if(playingExcerpt && ((!selected && !combinedList) || !matchingExcerpts.has(playingExcerpt))) {
      stopListPreview();
    }
    playbackStatus.hidden=true;
    if(combinedList) {
      const artistHeading=musicalCredits.has(selectedArtist.toLocaleLowerCase()) ? `From ${selectedArtist}` : selectedArtist;
      const heading=allExcerptsSelected ? 'All Excerpts' : multipleSelected ? 'Multiple Concepts' : favouritesSelected ? 'Favourites' : artistHeading;
      selected={path:selectedPath,concept:heading,files:[...matchingExcerpts.values()].map(({file})=>file)};
    }
    const showLevels=combinedList && !level;
    if(!allExcerptsSelected) $('library-review-status').hidden=true;
    const pageUrl=new URL(window.location.href);
    pageUrl.searchParams.set('level',levelKeys[level] || 'ALL');
    if (selected?.path) pageUrl.searchParams.set('concept',selected.path);
    else pageUrl.searchParams.delete('concept');
    if(selectedArtist) pageUrl.searchParams.set('artist',selectedArtist);
    else pageUrl.searchParams.delete('artist');
    if(favouritesOnly) {
      pageUrl.searchParams.set('show','favourites');
      pageUrl.searchParams.set('favourites',JSON.stringify([...visibleFavourites()]));
    } else {
      pageUrl.searchParams.delete('show');
      pageUrl.searchParams.delete('favourites');
    }
    pageUrl.searchParams.delete('includes');
    pageUrl.searchParams.delete('search');
    if(query) pageUrl.searchParams.set('search',$('library-search').value.trim());
    pageUrl.searchParams.set('sort',excerptSort.key);
    pageUrl.searchParams.set('direction',String(excerptSort.direction));
    pageUrl.searchParams.delete('duplicates');
    pageUrl.searchParams.delete('beat-count');
    if(missing) pageUrl.searchParams.set('missing',missing);
    else pageUrl.searchParams.delete('missing');
    window.history.replaceState(null,'',pageUrl);
    renderHeader();
    $('library-level-menu').hidden=detailView && !allExcerptsSelected;
    $('library-back-control').hidden=!(selectedPath || selectedArtist);
    $('library-concept-title').hidden=!(selected || selectedArtist);
    $('library-concept-title').textContent=selected ? conceptName(selected.concept) : selectedArtist;
    const recordings = matchingExcerpts.size;
    $('library-count').textContent = selected ? countLabel(selected.files.length,'excerpt') : `${countLabel(matches.length,'concept')} · ${countLabel(recordings,'excerpt')}`;
    $('library-search').placeholder = $('library-count').textContent;
    $('library-search').setAttribute('title',multipleSelected ? 'Separate concepts with a comma or +, for example Swing, Syncopation' : '');
    $('library-search').setAttribute('aria-label',selected ? `Search ${conceptName(selected.concept)}` : 'Search concepts, songs or artists');
    if (selected) {
      const excerpts=combinedList ? [...matchingExcerpts.values()] : selected.files.map(file=>({concept:selected,file}));
      const files=excerpts.map(({concept,file},index)=>{
        const item={file,concept,info:excerptInfo(file,concept),...(concept.fileMeta?.[file] || {})};
        const duration=item.trim
          ? (item.trim.endSeconds ?? item.duration)-item.trim.startSeconds
          : item.duration;
        return {...item,index,duration};
      });
      if (excerptSort.key) files.sort((a,b)=>{
        if (excerptSort.key==='name' || excerptSort.key==='artist') {
          const field=excerptSort.key==='name' ? 'heading' : 'artist';
          const av=a.info[field],bv=b.info[field];
          if (!av || !bv) return av ? -1 : bv ? 1 : a.index-b.index;
          return excerptSort.direction*av.localeCompare(bv,undefined,{numeric:true}) || a.index-b.index;
        }
        if (excerptSort.key==='level') {
          const order=Object.keys(levelKeys);
          return excerptSort.direction*(order.indexOf(a.concept.level)-order.indexOf(b.concept.level)) || a.info.heading.localeCompare(b.info.heading,undefined,{numeric:true}) || a.index-b.index;
        }
        const av=a[excerptSort.key],bv=b[excerptSort.key];
        if (!Number.isFinite(av)) return Number.isFinite(bv) ? 1 : a.index-b.index;
        if (!Number.isFinite(bv)) return -1;
        return excerptSort.direction*(av-bv) || a.index-b.index;
      });
      const columns=[['name','Title'],['artist','Artist'],['duration','Duration'],['size','Size'],...(showLevels ? [['level','Level']] : [])];
      $('library-results').innerHTML = `<div class="mc-table-wrap"><table class="mc-table library-excerpt-table${showLevels ? ' library-excerpt-levels' : ''}${reviewMode ? ' library-review-table' : ''}"><caption class="sr-only">${escape(conceptName(selected.concept))} excerpts</caption><thead><tr><th scope="col" class="library-number-column"><span class="sr-only">Number</span></th>${columns.map(([key,label])=>`<th scope="col"${key==='level' ? ' class="library-level-heading"' : ''} aria-sort="${excerptSort.key===key ? excerptSort.direction===1 ? 'ascending' : 'descending' : 'none'}"><button type="button" data-excerpt-sort="${key}" aria-label="Sort by ${label}">${label}<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${excerptSort.key===key ? excerptSort.direction===1 ? 'M12 19V5m-5 5 5-5 5 5' : 'M12 5v14m-5-5 5 5 5-5' : 'M8 19V5m-4 4 4-4 4 4m4-4v14m-4-4 4 4 4-4'}"/></svg></button></th>`).join('')}<th scope="col" class="library-download-heading">${reviewMode ? 'Playback' : 'Download'}</th>${reviewMode ? '<th scope="col" class="library-review-heading">Review</th><th scope="col" class="library-review-heading">Actions</th>' : ''}</tr></thead><tbody>${files.length ? files.map((item,index)=>`<tr${reviewMode ? ` data-review-path="${escape(item.concept.path)}" data-review-file="${escape(item.file)}"` : ''}><td class="library-number-column">${index+1}</td><td>${excerptLabel(item.file,item.concept,item.info,!allExcerptsSelected)}</td><td>${artistLabel(item.info,!artistSelected)}</td><td>${durationLabel(item.duration)}</td><td>${sizeLabel(item.size)}</td>${showLevels ? `<td class="library-excerpt-level"><span class="mc-level-badge" title="${escape(item.concept.level)}" aria-label="${escape(item.concept.level)}">${escape(levelKeys[item.concept.level])}</span></td>` : ''}<td>${playbackCell(item,reviewMode)}</td>${reviewMode ? reviewCells(item) : ''}</tr>`).join('') : `<tr><td colspan="${(showLevels ? 7 : 6)+(reviewMode ? 2 : 0)}">${query ? artistSelected ? 'No matching excerpts for this artist. Try another search.' : multipleSelected && terms.length>1 ? 'No excerpts feature all these concepts. Remove a concept or try another search.' : 'No matching excerpts in this concept. Try another search.' : missing ? 'No excerpts match this filter.' : favouritesOnly ? 'No favourites here yet.' : 'No excerpts catalogued yet.'}</td></tr>`}</tbody></table></div>`;
      if(playingExcerpt) showScrubber();
      const related = (selected.relatedConcepts || [])
        .map(path => conceptsByPath.get(path))
        .filter(Boolean);
      if (related.length) {
        const links = related.map(concept => {
          const params = new URLSearchParams({level:levelKeys[level] || 'ALL',concept:concept.path});
          return `<a href="?${escape(params.toString())}" data-concept-path="${escape(concept.path)}">${escape(conceptName(concept.concept))}</a>`;
        });
        $('library-results').insertAdjacentHTML('afterbegin', `<nav aria-label="Related concepts"><p class="library-access-note">Related concepts · ${links.join(' · ')}</p></nav>`);
      }
      return;
    }
    const categories = ['Styles','Melody and Harmony','Rhythm and Tempo','Texture, Structure and Form','Timbre'];
    $('library-results').innerHTML = matches.length ? `<div class="mc-table-wrap"><table class="mc-table"><caption class="sr-only">Audio concepts grouped by musical element</caption><thead><tr>${categories.map((category,index)=>`<th scope="col">${escape(window.MUSIC_CONCEPTS.categories[index])}</th>`).join('')}</tr></thead><tbody><tr>${categories.map(category=>`<td><ul>${matches.filter(c=>c.category===category).map(c=>`<li><a class="mc-levelled-link" href="?level=${escape(levelKeys[level] || 'ALL')}&amp;concept=${encodeURIComponent(c.path)}" data-concept-path="${escape(c.path)}"><span class="mc-concept-name">${escape(conceptName(c.concept))}</span>${!level ? `<span class="mc-link-badges"><span class="mc-level-badge" title="${escape(c.level)}" aria-label="${escape(c.level)}">${escape({'National 3':'N3','National 4':'N4','National 5':'N5','Higher':'H','Advanced Higher':'AH'}[c.level])}</span></span>` : ''}</a></li>`).join('')}</ul></td>`).join('')}</tr></tbody></table></div>` : '<p class="library-empty">No matching concepts or recordings. Try another search or choose a different level.</p>';
    if (concepts.some(c=>(!level || c.level===level) && c.files.some(file=>isMultiConceptExcerpt(c,file)))) {
      $('library-results').insertAdjacentHTML('beforeend', `<div class="library-multiple-link">For excerpts featuring multiple concepts, click <a href="?level=${escape(levelKeys[level] || 'ALL')}&amp;concept=multiple-concepts" data-concept-path="multiple-concepts">here</a>.</div>`);
    }
  }
  $('library-favourites-button').addEventListener('click',()=>{
    if($('library-favourites').value==='favourites') {
      sharedFavourites=null;
      restoreView(favouritesReturnView);
      favouritesReturnView=null;
    } else {
      favouritesReturnView=currentView();
      $('library-favourites').value='favourites';selectedPath=null;selectedArtist='';
      $('library-level').value='';$('library-search').value='';excerptSort={key:'name',direction:1};
      render();window.scrollTo({top:0,behavior:'instant'});
    }
  });
  $('library-filters').addEventListener('submit', e => e.preventDefault());
  function setReviewMessage(message) {
    const status=$('library-review-status');
    status.textContent=message;
    status.hidden=!message;
  }
  $('library-rename-cancel').addEventListener('click',()=>renameDialog.close());
  renameDialog.addEventListener('cancel',event=>{
    if(renameForm.querySelector('[type="submit"]').disabled) event.preventDefault();
  });
  renameDialog.addEventListener('close',()=>{
    // A queued close event can arrive after the next excerpt has opened.
    if(!renameDialog.open) clearTrimAudio();
  });
  trimAudio.addEventListener('loadedmetadata',()=>{
    if(trimSource && renameDialog.open) trimControls.forEach(button=>{button.disabled=false;});
  });
  trimAudio.addEventListener('pause',()=>{
    if(previewCut?.endSeconds!=null && trimAudio.currentTime>=previewCut.endSeconds) previewCut=null;
  });
  $('library-trim-set-start').addEventListener('click',()=>{
    renameForm.elements.trimStart.value=timing.format(trimAudio.currentTime);
    previewCut=null;
    trimMessage('');
  });
  $('library-trim-set-end').addEventListener('click',()=>{
    renameForm.elements.trimEnd.value=timing.format(trimAudio.currentTime);
    previewCut=null;
    trimMessage('');
  });
  $('library-trim-reset').addEventListener('click',()=>{
    renameForm.elements.trimStart.value='0:00';
    renameForm.elements.trimEnd.value='';
    previewCut=null;
    trimMessage('');
  });
  for(const field of [renameForm.elements.trimStart,renameForm.elements.trimEnd]) {
    field.addEventListener('input',()=>{previewCut=null;});
  }
  $('library-trim-preview').addEventListener('click',async ()=>{
    try {
      previewCut=readTrim();
      trimAudio.currentTime=previewCut.startSeconds;
      trimMessage('');
      await trimAudio.play();
    } catch(e) {
      trimMessage(e.message);
    }
  });
  renameForm.addEventListener('submit',async event=>{
    event.preventDefault();
    const edit=renamingExcerpt;
    const input=renameForm.elements;
    const save=renameForm.querySelector('[type="submit"]');
    const cancel=$('library-rename-cancel');
    const artist=input.artist.value.trim();
    save.disabled=cancel.disabled=true;
    trimMessage('');
    try {
      await saveReview(edit,{action:'rename',title:input.title.value,artist,artistChanged:artist!==edit.info.artist,trim:readTrim()});
      renameDialog.close();
      render();
      $('library-edit-'+encodeURIComponent(favouriteKey(edit.concept,edit.file)))?.focus();
      setReviewMessage('');
    } catch(e) {
      trimMessage(e.message);
    } finally {
      save.disabled=cancel.disabled=false;
    }
  });
  $('library-results').addEventListener('change',async event=>{
    const control=event.target.closest('[data-review-check]');
    if(!control) return;
    const row=control.closest('tr');
    const excerpt=reviewedExcerpt(row);
    const change={action:'review',status:control.checked ? 'verified' : 'unreviewed'};
    setReviewPending(excerpt,change);
    try {
      await saveReview(excerpt,change);
      setReviewMessage('');
    } catch(e) {
      setReviewMessage(e.message);
    } finally {
      setReviewPending(excerpt,null);
    }
  });
  for(const event of ['play','pause']) previewAudio.addEventListener(event,()=>updatePlayButton());
  for(const event of ['loadedmetadata','durationchange']) {
    previewAudio.addEventListener(event,updateScrubber);
  }
  for(const event of ['timeupdate','seeked','pause']) previewAudio.addEventListener(event,updateProgress);
  previewAudio.addEventListener('ended',()=>{
    if(playingExcerpt && previewAudio.ended) stopListPreview();
  });
  previewAudio.addEventListener('error',()=>{
    if(previewAudio.error) playbackFailed();
  });
  seek.addEventListener('input',()=>{
    if(!listTrim || seek.disabled) return;
    previewAudio.currentTime=listTrim.startSeconds+seek.valueAsNumber;
    updateProgress();
  });
  $('library-results').addEventListener('keydown',event=>{
    if(event.key==='Escape' && event.target.closest('.library-player-open')) {
      event.preventDefault();
      stopListPreview();
    }
  });
  $('library-results').addEventListener('error', event => {
    const image=event.target;
    if (!image.hasAttribute?.('data-library-artwork') || image.getAttribute('src')===quaverArtwork) return;
    unavailableArtwork.add(image.getAttribute('src'));
    const placeholder = image.hasAttribute('data-scottish-flag-fallback') && !unavailableArtwork.has(scottishFlag.src)
      ? scottishFlag : instrumentArtwork(image.dataset.instrumentArtwork);
    if (placeholder) {
      image.classList.add('library-artwork-poster');
      image.alt = placeholder.alt;
      image.parentElement.title = artworkCreditText(placeholder);
      image.src = placeholder.src;
      return;
    }
    image.classList.remove('library-artwork-poster');
    image.classList.add('library-artwork-placeholder');
    image.parentElement.removeAttribute('title');
    image.alt='';
    image.src=quaverArtwork;
  }, true);
  $('library-filters').addEventListener('input', event => {
    if(event.target.id==='library-level' && selectedPath!=='all-excerpts') selectedPath=null;
    render();
  });
  $('library-results').addEventListener('click', async event => {
    const action=event.target.closest('[data-review-action]');
    if(action) {
      const excerpt=reviewedExcerpt(action.closest('tr'));
      const {concept,file,info}=excerpt;
      if(action.dataset.reviewAction==='rename') {
        renamingExcerpt=excerpt;
        const trim=concept.fileMeta[file].trim;
        stopListPreview();
        renameForm.elements.title.value=info.rawHeading;
        renameForm.elements.artist.value=info.artist;
        renameForm.elements.trimStart.value=timing.format(trim?.startSeconds ?? 0);
        renameForm.elements.trimEnd.value=trim?.endSeconds==null ? '' : timing.format(trim.endSeconds);
        trimMessage('');
        action.focus({preventScroll:true});
        renameDialog.showModal();
        void loadTrimAudio(excerpt);
        renameForm.elements.title.select();
        return;
      }
      const numbered=/^Unnamed \d+$/.test(concept.fileMeta[file]?.title || '');
      const detail=' The audio file will move to the Hub’s local archive.' +
        (numbered ? ' The remaining unnamed excerpts will be renumbered.' : '');
      if(!window.confirm('Delete “'+info.heading+'” from the Audio Library catalogue?'+detail)) return;
      const change={action:'delete'};
      setReviewPending(excerpt,change);
      try {
        await saveReview(excerpt,change);
        if(playingExcerpt===favouriteKey(concept,file) || numbered && playingExcerpt.startsWith(concept.path+'/')) {
          stopListPreview();
        }
        render();
        setReviewMessage('');
      } catch(e) {
        setReviewMessage(e.message);
      } finally {
        setReviewPending(excerpt,null);
      }
      return;
    }
    const play=event.target.closest('.library-artwork-play, .library-excerpt-title, .library-play');
    if(play) {
      await togglePreview(play.closest('tr').querySelector('.library-artwork-play'));
      return;
    }
    const favourite=event.target.closest('[data-favourite-key]');
    if(favourite) {
      const key=favourite.dataset.favouriteKey;
      const list=visibleFavourites();
      if(list.has(key)) list.delete(key);else list.add(key);
      if(list===favourites) {
        try {window.localStorage.setItem('mlh-concept-audio-favourites',JSON.stringify([...favourites]));} catch {}
      }
      render();
      Array.from($('library-results').querySelectorAll('[data-favourite-key]')).find(button=>button.dataset.favouriteKey===key)?.focus({preventScroll:true});
      return;
    }
    const artist=event.target.closest('[data-library-artist]');
    if(artist) {
      if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();detailHistory.push(currentView());
      selectedArtist=artist.dataset.libraryArtist;selectedPath=null;
      $('library-level').value='';$('library-search').value='';
      render();$('library-back').focus({preventScroll:true});
      window.scrollTo({top:0,behavior:'instant'});return;
    }
    const sort=event.target.closest('[data-excerpt-sort]');
    if (sort) {
      const key=sort.dataset.excerptSort;
      excerptSort={key,direction:excerptSort.key===key ? -excerptSort.direction : 1};
      render();
      $('library-results').querySelector(`[data-excerpt-sort="${key}"]`).focus({preventScroll:true});
      return;
    }
    const concept = event.target.closest('[data-concept-path]');
    if (concept) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if(selectedArtist || selectedPath || $('library-favourites').value==='favourites') {
        detailHistory.push(currentView());
        if(selectedArtist) $('library-level').value=concept.dataset.conceptLevel || '';
      } else {
        catalogueScrollPosition=window.scrollY;
        catalogueQuery=$('library-search').value;
      }
      $('library-search').value='';
      excerptSort={key:'name',direction:1};
      selectedPath=concept.dataset.conceptPath;
      render();
      $('library-back').focus({preventScroll:true});
      window.scrollTo({top:0,behavior:'instant'});
    }
  });
  $('library-back').classList.add(...window.MLH.ToolbarButtonClass.split(' '));
  $('library-back').addEventListener('click', () => {
    if(detailHistory.length) {
      restoreView(detailHistory.pop());
      return;
    }
    if(selectedArtist) {
      if(selectedPath) selectedPath=null;else selectedArtist='';
      $('library-level').value='';$('library-search').value='';render();
      window.scrollTo({top:0,behavior:'instant'});return;
    }
    const previousPath=selectedPath;
    $('library-search').value=catalogueQuery;
    selectedPath=null;render();
    const returnControl=previousPath==='all-excerpts' ? $('library-search') :
      Array.from($('library-results').querySelectorAll('[data-concept-path]')).find(link=>link.dataset.conceptPath===previousPath);
    returnControl?.focus({preventScroll:true});
    window.scrollTo({top:catalogueScrollPosition,behavior:'instant'});
  });
  fetch('audio-concept-library-data.json?v=f9beaef7d89d', {cache:'reload'}).then(response => {
    if (!response.ok) throw new Error('Catalogue unavailable');
    return response.json();
  }).then(data => {
    concepts=data.concepts;
    for(const concept of concepts) conceptsByPath.set(concept.path,concept);
    const artistAliases=new Map(Object.entries(data.artistAliases || {}).map(([name, artist])=>[name.toLocaleLowerCase(),artist]));
    selectedArtist=artistAliases.get(selectedArtist.trim().toLocaleLowerCase()) || selectedArtist;
    const oldFavourites=new Map(), renamedFavourites=new Map();
    for(const concept of concepts) {
      if(concept.sharedExcerptsFrom) {
        const collection=excerptCollection(concept);
        const savedKeys=new Map(collection.files.map(file=>[originalFilename(collection,file),savedExcerptKey(collection,file)]));
        for(const [previous,original] of Object.entries(concept.previousExcerpts || {})) {
          const key=savedKeys.get(original);
          if(key) {
            oldFavourites.set(concept.path+'/'+previous,key);
            oldFavourites.set('source:'+concept.path+'/'+previous,key);
          }
        }
      }
      for(const file of concept.files) {
        const key=savedExcerptKey(concept,file);
        const {previousFilename:previous,musicalTitle}=concept.fileMeta?.[file] || {};
        if(musicalTitle) musicalCredits.add(musicalTitle.toLocaleLowerCase());
        if(!previous || !/^Unnamed \d+\./.test(file)) oldFavourites.set(favouriteKey(concept,file),key);
        oldFavourites.set(favouriteKey(concept,originalFilename(concept,file)),key);
        if(previous) renamedFavourites.set(favouriteKey(concept,previous),key);
      }
    }
    const migrateKeys=keys=>new Set([...keys].map(key=>renamedFavourites.get(key) || oldFavourites.get(key) || key));
    favourites=migrateKeys(favourites);
    if(sharedFavourites) {
      sharedFavourites=migrateKeys(sharedFavourites);
      // Reloading your own Favourites page should still edit your saved list.
      if(sharedFavourites.size===favourites.size && [...sharedFavourites].every(key=>favourites.has(key))) sharedFavourites=null;
    }
    if(selectedPath && !['multiple-concepts','all-excerpts'].includes(selectedPath) && !concepts.some(c=>c.path===selectedPath)) selectedPath=null;
    for (const [id, key] of [['library-level','level']]) {
      [...new Set(concepts.map(c=>c[key]))].forEach(value => $(id).add(new Option(value,value)));
    }
    $('library-level').value=Object.keys(levelKeys).find(level=>levelKeys[level]===new URLSearchParams(window.location.search).get('level')) || '';
    if(selectedArtist && !selectedPath) $('library-level').value='';
    const selectedConcept=concepts.find(c=>c.path===selectedPath);
    if(selectedConcept?.category==='Multiple Concepts') {
      selectedPath='multiple-concepts';
      $('library-level').value=selectedConcept.level;
      const url=new URL(window.location.href);
      url.searchParams.set('level',levelKeys[selectedConcept.level]);
      window.history.replaceState(null,'',url);
    }
    if(selectedConcept && $('library-level').value && $('library-level').value!==selectedConcept.level) {
      $('library-level').value=selectedConcept.level;
      const url=new URL(window.location.href);
      url.searchParams.set('level',levelKeys[selectedConcept.level]);
      window.history.replaceState(null,'',url);
    }
    const params=new URLSearchParams(window.location.search);
    $('library-search').value=params.get('search') || (selectedPath==='multiple-concepts' ? params.getAll('includes').map(conceptName).join(' + ') : '');
    $('library-favourites').value=new URLSearchParams(window.location.search).get('show')==='favourites' ? 'favourites' : '';
    $('library-favourites-button').disabled=false;
    $('library-search').disabled=false;
    for (const [id, title, glyph] of [['library-level','Level','levels']]) {
      ReactDOM.createRoot($(id+'-menu')).render(h(FilterMenu,{id,title,glyph}));
    }
    render();
  }).catch(() => { $('library-count').textContent='The catalogue could not be loaded.'; $('library-search').placeholder='Library unavailable'; $('library-search').disabled=true; $('library-results').innerHTML='<p class="library-empty" role="alert">The catalogue could not be loaded. Refresh the page to try again.</p>'; });
})();
