const footerScriptUrl = document.currentScript?.src || window.location.href;

const hasHubUiStylesheet = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
  .some(link => {
    try {
      return new URL(link.href, window.location.href).pathname.endsWith("/styles/hub-ui.css");
    } catch {
      return link.getAttribute("href")?.split("?")[0].endsWith("styles/hub-ui.css");
    }
  });

if (!hasHubUiStylesheet) {
  const hubStyle = document.createElement("link");
  hubStyle.rel = "stylesheet";
  hubStyle.href = new URL("./styles/hub-ui.css?v=e0874f805a44", footerScriptUrl).href;
  document.head.appendChild(hubStyle);
}

const footerShellClass = window.MLH?.shell?.footerShellClass || "bg-white";
if (!document.getElementById('mlh-close-controls-script')) {
  const closeControls = document.createElement('script');
  closeControls.id = 'mlh-close-controls-script';
  closeControls.src = new URL('./shared/hub-close-controls.js?v=7b23e89e3d9a', footerScriptUrl).href;
  document.head.appendChild(closeControls);
}
if (!window.MLHMenuScrollFades && !Array.from(document.scripts).some(script =>
  script.src && new URL(script.src).pathname.endsWith("/shared/hub-menu-fades.js")
)) {
  const scrollFades = document.createElement("script");
  scrollFades.src = new URL("./shared/hub-menu-fades.js?v=9f732bc82542", footerScriptUrl).href;
  document.head.appendChild(scrollFades);
}
const footerHomeUrl = new URL("./", footerScriptUrl).href;
const footerLogoUrl = new URL("./app-icons/the-music-learning-hub-logo.svg", footerScriptUrl).href;
const footerIcon = (file, small = false) =>
  `<img class="footer-about-icon${small ? " is-small" : ""}" src="${new URL("./ui-icons/" + file, footerScriptUrl).href}" alt="">`;
const footerActivityLabels = [
  ["Audio Questions", "Answer questions about musical examples.", footerIcon("audio-svgrepo-com.svg?v=20260722-smaller15")],
  ["Collections", "Practise using curated or saved collections.", footerIcon("concept-collections.svg")],
  ["Medals Available", "Earn medals by meeting activity targets.", '<span class="footer-about-icon footer-about-medal"></span>'],
  ["Teacher Tool", "Apps designed specifically for teachers.", '<svg class="footer-about-icon" viewBox="-3 -3 30 30" fill="currentColor"><circle cx="12" cy="7.5" r="3.5"/><path d="M5 20v-2a7 7 0 0 1 14 0v2z"/></svg>'],
  ["Share", "Send a link or QR code with the current activity settings.", footerIcon("qr-code-svgrepo-com.svg?v=20261106-roundest", true)],
  ["Host", "Start a classroom game that participants can join by QR code.", footerIcon("lobby-players.svg")],
  ["Worksheet", "Print a worksheet using the current settings.", footerIcon("worksheet.svg?v=20261103-worksheet-svg-2", true)],
];

document.body.insertAdjacentHTML("beforeend", `
<footer class="footer ${footerShellClass}" id="resources">
  <div class="footer-grid">

    <div class="footer-brand">
      <a href="${footerHomeUrl}" aria-label="Return to Music Learning Hub home page">
        <img
          src="${footerLogoUrl}"
          alt="The Music Learning Hub"
          class="brand-wordmark footer-wordmark"
        />
      </a>
    </div>

    <div>
      <h2>About</h2>
      <p>
        Interactive resources for learning and teaching music.
        Find out more
        <a class="text-link" href="#" data-open="aboutOverlay">here</a>.
      </p>
    </div>

    <div>
      <h2>Feedback</h2>
      <p>
        If you have any suggestions on how to improve the Hub,
        please click
        <a
          class="text-link"
          href="https://forms.cloud.microsoft/e/vW5PPdW154"
          target="_blank"
          rel="noopener noreferrer"
        >here</a>.
      </p>
    </div>

    <div id="contact">
      <h2>Contact</h2>
      <p>
        Robert Tennant<br />
        Teacher of Music<br />
        gw19tennantrobert1@<wbr>glow.sch.uk
      </p>
    </div>

  </div>

  <div class="copyright">
    The Music Learning Hub · <a class="version-link" href="#versionOverlay" data-open="versionOverlay">Version 2.1</a> · 2026
  </div>
</footer>

<div id="aboutOverlay" class="overlay">
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="aboutOverlayTitle">
    <button class="close-btn" type="button" data-close aria-label="Close About information">×</button>
    <h2 id="aboutOverlayTitle">About</h2>
    <p>The Music Learning Hub brings together interactive learning resources and classroom tools to help pupils understand music. It develops music literacy alongside a broader understanding of musical concepts through exploration, practice and play.</p>
    <p>Organised by level and topic from <strong>National 3</strong> to <strong>Advanced Higher</strong>, the Hub supports classroom teaching, revision and independent study around <strong>Qualifications Scotland</strong> music concepts.</p>
    <p>Built by a music teacher, combining classroom experience with AI-assisted development.</p>
    <ul class="footer-about-legend" role="list" aria-label="Activity labels">
      ${footerActivityLabels.map(([label, description, icon]) => `
        <li>
          <h3><span class="footer-about-badge" aria-hidden="true">${icon}</span>${label}</h3>
          <p>${description}</p>
        </li>
      `).join("")}
    </ul>
  </div>
</div>

<div id="versionOverlay" class="overlay">
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="versionOverlayTitle">
    <button class="close-btn" type="button" data-close aria-label="Close updates">×</button>
    <h2 id="versionOverlayTitle">Updates</h2>
    <div class="release-notes-content" data-scroll-fade-panel role="region" aria-label="Update history" tabindex="0">
    <p class="release-notes-version"><strong>Version 2.1 • <time datetime="2026-12">December 2026</time></strong></p>
    <ul class="release-notes-list">
      <li>Added three two-player games. Answer music questions in <strong>Dice</strong> and <strong>Snakes and Ladders</strong>, or match notes, rests and beat counts in <strong>Rhythm Snap</strong>.</li>
      <li>Added a separate <strong>Teacher Controls</strong> window to <strong>Family Fortunes</strong> so teachers can mark spoken answers while pupils see the game board.</li>
      <li>Expanded <strong>Host</strong> with more classroom activities, including concept quizzes and music literacy questions.</li>
      <li>Improved the clarity of musical notation in <strong>Digital Question Papers</strong>, including the Higher Music 2026 paper.</li>
      <li>Extended <strong>Exam Trends</strong> to music literacy in the <strong>Concept Dictionary</strong>. See which skills appeared in past papers and open the relevant questions.</li>
      <li>Expanded the <strong>Concept Audio Library</strong> with more recordings, fuller titles, artist credits and portraits. Select an artist to explore their other examples.</li>
      <li>Reorganised <strong>Games</strong> on the homepage into Individual, Multiplayer and Hosted sections, and <strong>Listening</strong> into Revise, Practice and Resources.</li>
      <li>Bug fixes and improvements across the Hub.</li>
    </ul>
    <p class="release-notes-version"><strong>Version 2.0 • <time datetime="2026-11">November 2026</time></strong></p>
    <ul class="release-notes-list">
      <li>Updated the name to <strong>The Music Learning Hub</strong>, bringing music literacy, listening, games, performing, composing and teaching tools together.</li>
      <li>Added <strong>Escape Room</strong>: explore six rooms, solve musical knowledge, literacy and listening clues, and use the answers to unlock each door. Includes object sound effects, hints and medal rewards.</li>
      <li>Added <strong>Concept Dictionary</strong> from National 3 to Advanced Higher, with definitions, listening guidance, audio and video examples, related concepts, revision groups and links to practice activities.</li>
      <li>Added <strong>Audio Library</strong>, a repository of concept audio examples from National 3 to Advanced Higher.</li>
      <li>Added <strong>Exam Trends</strong> to the Dictionary, showing how often concepts appear in reviewed listening papers and linking to relevant questions in the Digital Question Papers.</li>
      <li>Added <strong>Digital Question Papers</strong> at Advanced Higher level.</li>
      <li>Expanded <strong>Practice Questions</strong> with exam-style literacy tasks, audio, marking feedback, worksheets and a full-screen score view for longer questions.</li>
      <li>Added <strong>Keyboard Note Identification</strong> from National 3 to Advanced Higher. Name highlighted keys or match written notes to keys, with level-specific options and printable worksheets.</li>
      <li>Added <strong>Crosswords</strong>, <strong>Connections</strong>, <strong>Word Search</strong>, <strong>Sort</strong> and <strong>Charades</strong>, available from the Games section.</li>
      <li>Added <strong>Composition Studio</strong> for creating and playing chord progressions, melodies and drum patterns.</li>
      <li>Added <strong>Digital Performance Assessment</strong> for recording performing assessments, feedback and marks.</li>
      <li>Added <strong>Interactive Piano</strong> for playing notes and chords with a mouse, touchscreen or computer keyboard.</li>
      <li>Added <strong>Classroom Timer</strong> with countdowns, stopwatches and custom labels for classroom activities.</li>
      <li>Added <strong>Stave Paper Generator</strong> for creating and downloading blank and piano manuscript paper.</li>
      <li>Added <strong>Chromatic Tuner</strong> with live pitch feedback and guided string tuning for guitar, bass guitar, ukulele and violin.</li>
      <li>Added <strong>Host</strong> across Music Literacy and selected games. Pupils join by QR code and play the same questions or puzzle. Hosting is in beta and may behave unexpectedly.</li>
      <li>Improved navigation, activity controls, notation, accessibility and the fitted desktop layout across the Hub.</li>
      <li>Bug fixes and other improvements across the Hub.</li>
    </ul>
    <p class="release-notes-version"><strong>Version 1.1 • <time datetime="2026-10">October 2026</time></strong></p>
    <ul class="release-notes-list">
      <li>Added and expanded <strong>Ear Training</strong> (formerly Aural Recognition) from National 3 to Advanced Higher, with customisable listening exercises, generated musical excerpts and choice or typed answers.</li>
      <li>Added <strong>Family Fortunes</strong> from National 3 to Advanced Higher, with two-team play, face-offs, play or pass, steals, scoring and editable rounds.</li>
      <li>Added <strong>Metronome</strong> with adjustable tempo, tap tempo, beats per bar, accents and subdivisions.</li>
      <li>Bug fixes and other improvements across the Hub.</li>
    </ul>
    <p class="release-notes-version"><strong>Version 1.0 • <time datetime="2026-08">August 2026</time></strong></p>
    <ul class="release-notes-list">
      <li>Initial release of The Music Learning Hub.</li>
    </ul>
    </div>
  </div>
</div>
`);

const footerStyle = document.createElement("style");
footerStyle.textContent = `
  .footer .footer-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
  }

  .footer .footer-brand {
    justify-content: center;
  }

  .footer .footer-wordmark {
    width: 187px !important;
    transform: translateX(-12px);
  }



  .footer .text-link:hover,
  .footer .text-link:focus-visible {
    text-decoration: underline !important;
  }

  .footer .version-link {
    color: inherit;
    font-weight: 400;
    text-decoration: none;
  }

  .footer .version-link:hover,
  .footer .version-link:focus-visible {
    text-decoration: underline;
  }

  #aboutOverlay .close-btn,
  #versionOverlay .close-btn {
    color: #000;
    right: 14px;
    width: 38px;
    height: 38px;
    background: #eff6ff;
    font-weight: 700;
  }

  #aboutOverlay .modal,
  #versionOverlay .modal {
    box-sizing: border-box;
    min-width: 0;
    width: min(100%, 560px);
    max-height: 90vh;
    padding: 28px;
    border-radius: 24px;
    background: #fff;
    box-shadow: 0 24px 60px rgba(0, 0, 0, .25);
  }

  #aboutOverlay .modal { width: min(100%, 640px); }
  #aboutOverlayTitle { margin: 8px 44px 16px 0; font-size: 1.5rem; }

  .footer-about-legend {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px 24px;
    margin: 16px 0 0;
    padding: 16px 0 0;
    border-top: 1px solid #e2e8f0;
    font-size: .85rem;
    list-style: none;
  }

  .footer-about-legend h3 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    color: #0f172a;
    font-size: .95rem;
    font-weight: 700;
    line-height: 1.3;
  }

  #aboutOverlay .footer-about-legend p { margin: 4px 0 0; line-height: 1.45; }

  .footer-about-badge {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 1.72em;
    height: 1.32em;
    border: 1px solid #e5e7eb;
    border-radius: 999px;
    background: #fff;
    box-shadow: 0 1px 2px rgba(15, 23, 42, .06);
  }

  .footer-about-icon { width: 1.05em; height: 1.05em; object-fit: contain; }
  .footer-about-icon.is-small { width: .78em; height: .78em; }
  .footer-about-medal {
    background: #000;
    mask: url("${new URL("./ui-icons/bronze.svg", footerScriptUrl).href}") center / auto 58% no-repeat;
  }

  /* Keep the title and close button outside the scrolling release notes. */
  #versionOverlay .modal {
    display: flex;
    flex-direction: column;
    width: min(100%, 700px);
    overflow: hidden;
  }

  #versionOverlayTitle {
    flex-shrink: 0;
    padding-right: 44px;
  }

  #versionOverlay .close-btn { z-index: 2; }
  #versionOverlay .release-notes-content {
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  #versionOverlay .release-notes-version {
    color: #000;
  }

  #versionOverlay .release-notes-list + .release-notes-version {
    margin-top: 24px;
  }

  #versionOverlay .release-notes-list {
    margin: 0;
    padding-left: 22px;
    list-style: disc outside;
    color: #475569;
    line-height: 1.55;
  }

  #versionOverlay .release-notes-list li + li {
    margin-top: 10px;
  }
`;
document.head.appendChild(footerStyle);

let footerOpener = null;
function closeFooterOverlay(overlay) {
  if (!overlay?.classList.contains("is-open")) return;
  overlay.classList.remove("is-open");
  footerOpener?.focus({ preventScroll: true });
  footerOpener = null;
}

document.addEventListener("click", event => {
  const opener = event.target.closest("[data-open='aboutOverlay'], [data-open='versionOverlay']");
  if (opener) {
    event.preventDefault();
    const overlay = document.getElementById(opener.dataset.open);
    if (!overlay) return;
    footerOpener = opener;
    overlay.classList.add("is-open");
    overlay.querySelector("[data-close]")?.focus({ preventScroll: true });
    return;
  }
  const overlay = event.target.closest("#aboutOverlay, #versionOverlay");
  if (overlay && (event.target === overlay || event.target.closest("[data-close]"))) closeFooterOverlay(overlay);
});

// Handle keys inside the open overlay before they reach activity shortcuts.
for (const overlay of document.querySelectorAll("#aboutOverlay, #versionOverlay")) {
  overlay.addEventListener("keydown", event => {
    if (!overlay.classList.contains("is-open")) return;
    event.stopPropagation();
    if (event.key === "Escape") closeFooterOverlay(overlay);
    if (event.key === "Tab") window.MLH.cycleDialogFocus(event, overlay);
  });
}
