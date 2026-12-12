/* LE BOARD : interface de la réunion. Le moteur (board.js) gère agents, voix et tours ;
 * ce fichier ne fait qu'afficher ce qu'il annonce et lui transmettre les clics.
 * Aucune clé API ici : elle est saisie à l'accueil et gardée par Board.setCle (stockage local). */
(() => {
'use strict';

const $ = (s) => document.querySelector(s);
const AGENTS = Board.AGENTS;
const COULEURS = { marc: '#107c41', ines: '#0f6cbd', claire: '#8764b8', yanis: '#ca5010', victor: '#a4262c' };
const agent = (id) => AGENTS.find((a) => a.id === id);

const etat = { enCours: false, t0: 0, chrono: null, flux: null, micro: true, parole: '', actif: null, faits: new Set(), statut: {} };

/* ---------- Construction de la scène ---------- */
const el = (tag, cls, texte) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (texte != null) e.textContent = texte;
  return e;
};
const avatar = (id, cls = 'mi') => {
  const a = agent(id);
  const e = el('div', a ? cls : `${cls} ini`, a ? a.emoji : 'TO');
  e.style.setProperty('--c', a ? COULEURS[id] : '#444791');
  e.setAttribute('aria-hidden', 'true');
  return e;
};

for (const a of AGENTS) {
  const t = el('div', 'tile');
  t.id = `tile-${a.id}`;
  const ava = avatar(a.id, 'ava');
  const dots = el('span', 'dots');
  dots.append(el('i'), el('i'), el('i'));
  ava.append(dots);
  const nom = el('span', 'name', a.nom);
  nom.append(el('span', 'role', `· ${a.role}`));
  const st = el('span', 'status', 'à l’écoute'); st.id = `st-${a.id}`;
  const sub = el('div', 'sub'); sub.id = `sub-${a.id}`;
  t.append(ava, el('span', 'domaine', a.domaine), nom, st, sub);
  $('#stage').append(t);
}

/* ---------- Panneau latéral ---------- */
const LIBELLE = { parle: '🔊 parle', reflechit: 'réfléchit…', fait: 'a posé sa question', '': 'à l’écoute' };

function participants() {
  const p = $('#people');
  p.replaceChildren(el('div', 'p aide', `${AGENTS.length + 1} participants, dont ${AGENTS.length} membres du board`));
  const ligne = (id, nom, role, st) => {
    const r = el('div', 'p');
    const d = el('div', null, nom); d.append(el('small', null, role));
    r.append(avatar(id), d, el('span', `st${st === 'parle' ? ' on' : ''}`, id === 'moi' ? (st === 'parle' ? '🎙️ à toi' : 'en ligne') : LIBELLE[st || '']));
    p.append(r);
  };
  ligne('moi', 'Toi', 'Porteur du projet', etat.statut.moi);
  for (const a of AGENTS) ligne(a.id, a.nom, `${a.role} · ${a.domaine}`, etat.statut[a.id]);
}

function ouvrir(vue) {
  const side = $('#side');
  if (!side.hidden && side.dataset.vue === vue) { fermerPanneau(); return; }
  side.hidden = false; side.dataset.vue = vue;
  $('#chat').hidden = vue !== 'chat';
  $('#people').hidden = vue !== 'people';
  $('#sideTitle').textContent = vue === 'chat' ? 'Conversation' : `Participants (${AGENTS.length + 1})`;
  for (const [b, v] of [['#bChat', 'chat'], ['#bPeople', 'people']]) {
    $(b).classList.toggle('active', vue === v); $(b).setAttribute('aria-pressed', vue === v);
  }
  if (vue === 'people') participants();
}
function fermerPanneau() {
  $('#side').hidden = true;
  for (const b of ['#bChat', '#bPeople']) { $(b).classList.remove('active'); $(b).setAttribute('aria-pressed', 'false'); }
}
$('#side').dataset.vue = 'chat';
$('#bChat').onclick = () => ouvrir('chat');
$('#bPeople').onclick = () => ouvrir('people');
$('#sideClose').onclick = fermerPanneau;
if (matchMedia('(max-width:900px)').matches) fermerPanneau();

function dire(qui, texte) {
  const d = el('div');
  if (!qui) { d.className = 'm sys'; d.textContent = texte; }
  else {
    const a = agent(qui);
    d.className = qui === 'moi' ? 'm me' : 'm';
    const bulle = el('div', 'bub');
    bulle.append(el('div', 'w', a ? `${a.nom} · ${a.role}` : 'Toi'), el('div', null, texte));
    d.append(avatar(qui), bulle);
  }
  $('#chat').append(d);
  $('#chat').scrollTop = $('#chat').scrollHeight;
}

/* ---------- Tuiles ---------- */
function activer(id, mode) {
  for (const t of document.querySelectorAll('.tile')) t.classList.remove('parle', 'reflechit');
  // L'agent précédent a fini son tour.
  if (etat.actif && etat.actif !== id && etat.actif !== 'moi' && id !== 'moi') {
    etat.faits.add(etat.actif);
  }
  for (const a of AGENTS) {
    const st = a.id === id ? mode : etat.faits.has(a.id) ? 'fait' : '';
    etat.statut[a.id] = st;
    $(`#st-${a.id}`).textContent = LIBELLE[st || ''];
    $(`#tile-${a.id}`).classList.toggle('passe', st === 'fait');
  }
  etat.statut.moi = id === 'moi' ? 'parle' : '';
  if (id) {
    $(`#tile-${id}`).classList.add(mode);
    if (id !== 'moi') etat.actif = id;
  }
  if (!$('#people').hidden) participants();
}

/* ---------- Branchement du moteur ---------- */
const board = new Board({
  onMode(mode, raison) {
    const m = $('#mode');
    m.hidden = false;
    m.className = `mode ${mode}`;
    m.textContent = mode === 'ia' ? '● IA' : '● Mode démo';
    m.title = raison || '';
    if (mode === 'demo' && raison && raison !== 'Pas de clé API') dire(null, `Passage en mode démo : ${raison}`);
  },
  onVoix(mode, raison) {
    const v = $('#voix');
    v.hidden = false;
    v.className = `mode ${mode === 'elevenlabs' ? 'ia' : ''}`;
    v.textContent = mode === 'elevenlabs' ? '🔊 Voix ElevenLabs' : '🔊 Voix du navigateur';
    v.title = raison || '';
    if (mode === 'navigateur' && raison && raison !== 'Pas de clé ElevenLabs') dire(null, `Passage à la voix du navigateur : ${raison}`);
  },
  onActif(id, mode) {
    activer(id, mode);
    $('#attente').hidden = !(etat.enCours && id === null);
  },
  onSousTitre(qui, texte) {
    $(`#sub-${qui}`).textContent = texte;
    if (qui === 'moi') etat.parole = texte;
    else dire(qui, texte);
  },
  onEcoute(type) {
    const tour = $('#tour');
    if (type) {
      etat.parole = '';
      $('#sub-moi').textContent = '';
      $('#consigne').textContent = type === 'pitch' ? 'À toi : pitche ton projet !' : 'À toi de répondre';
      $('#fin').disabled = false;
      $('#txt').value = '';
      tour.hidden = false;
      $('#st-moi').textContent = etat.micro ? '🎙️ je t’écoute…' : 'micro coupé';
    } else {
      tour.hidden = true;
      $('#st-moi').textContent = '';
      dire('moi', etat.parole || '(pas de réponse)');
    }
  },
  onMicroIndisponible(raison) {
    // Le moteur le signale à chaque tour : on ne prévient qu'une fois par réunion.
    if (etat.microPrevenu !== raison) dire(null, `${raison} Écris ta réponse dans la zone de texte.`);
    etat.microPrevenu = raison;
    $('#txt').placeholder = 'Écris ta réponse ici';
    $('#txt').focus();
  },
  onBulletin(b) {
    etat.enCours = false;
    $('#attente').hidden = true;
    clearInterval(etat.chrono);
    afficherBulletin(b);
  },
});

/* ---------- Bulletin ---------- */
const virgule = (n) => String(n).replace('.', ',');
function texteBulletin(b) {
  return [
    `LE BOARD : ${$('#titreProjet').textContent}`,
    `Verdict : ${b.verdict} (${virgule(b.noteGlobale)}/10)`, b.phrase, '',
    ...AGENTS.map((a) => `${a.domaine} : ${virgule(b.agents[a.id].note)}/10. ${a.nom} : ${b.agents[a.id].avis}`), '',
    'Forces', ...b.forces.map((f) => `- ${f}`), '',
    'À travailler en priorité', ...b.failles.map((f, i) => `${i + 1}. ${f}`),
  ].join('\n');
}

function afficherBulletin(b) {
  etat.bulletin = b;
  const classe = { GO: 'go', 'À RETRAVAILLER': 'retravailler', 'NO GO': 'nogo' }[b.verdict] || '';
  const v = $('#bVerdict');
  v.className = `verdict ${classe}`;
  v.textContent = b.verdict;
  v.append(el('small', null, `${String(b.noteGlobale).replace('.', ',')} / 10`));
  $('#bPhrase').textContent = b.phrase;

  const notes = $('#bNotes');
  notes.replaceChildren();
  for (const a of AGENTS) {
    const { note, avis } = b.agents[a.id];
    const l = el('div', 'ligne');
    const qui = el('span', 'qui', a.nom); qui.append(el('small', null, ` · ${a.domaine}`));
    const jauge = el('div', 'jauge'); const barre = el('i'); barre.style.width = `${note * 10}%`; barre.style.background = COULEURS[a.id]; jauge.append(barre);
    l.append(avatar(a.id), qui, el('span', 'val', `${String(note).replace('.', ',')}/10`), jauge, el('div', 'avis', `« ${avis} »`));
    notes.append(l);
    // La note reste aussi affichée sur la tuile.
    const tuile = $(`#tile-${a.id}`);
    tuile.querySelector('.note')?.remove();
    tuile.append(el('span', 'note', `${String(note).replace('.', ',')}/10`));
  }
  $('#bForces').replaceChildren(...b.forces.map((f) => el('li', null, f)));
  $('#bFailles').replaceChildren(...b.failles.map((f) => el('li', null, f)));
  $('#bSource').textContent = b.source === 'ia' ? 'Bulletin rédigé par l’IA à partir de tes réponses.' : 'Mode démo : notes calculées à partir de tes réponses (longueur, chiffres, esquives).';
  $('#bulletin').hidden = false;
  dire(null, `Verdict du board : ${b.verdict} (${String(b.noteGlobale).replace('.', ',')}/10).`);
}

/* ---------- Commandes ---------- */
function terminer() {
  if ($('#fin').disabled) return;
  $('#fin').disabled = true;
  const tape = $('#txt').value.trim();
  if (tape) etat.parole = tape;
  board.terminer(tape);
}
$('#fin').onclick = terminer;
$('#txt').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) terminer(); });

$('#bMic').onclick = () => {
  etat.micro = !etat.micro;
  board.setMicro(etat.micro);
  $('#bMic').classList.toggle('live', etat.micro);
  $('#bMic').classList.toggle('off', !etat.micro);
  $('#micLbl').textContent = etat.micro ? 'Micro' : 'Micro coupé';
  if (!$('#tour').hidden) $('#st-moi').textContent = etat.micro ? '🎙️ je t’écoute…' : 'micro coupé';
};

$('#bCam').onclick = () => {
  const piste = etat.flux?.getVideoTracks()[0];
  if (!piste) return;
  piste.enabled = !piste.enabled;
  $('#bCam').classList.toggle('active', piste.enabled);
};

function reinitialiser() {
  board.quitter();
  etat.enCours = false;
  clearInterval(etat.chrono);
  etat.actif = null; etat.faits.clear(); etat.statut = {}; etat.microPrevenu = null;
  activer(null, null);
  $('#tour').hidden = true;
  $('#attente').hidden = true;
  for (const s of document.querySelectorAll('.sub')) s.textContent = '';
  for (const n of document.querySelectorAll('.tile .note')) n.remove();
  $('#chat').replaceChildren();
}

$('#bQuitter').onclick = () => {
  reinitialiser();
  $('#bulletin').hidden = true;
  $('#accueil').hidden = false;
};
$('#rejouer').onclick = () => { $('#bulletin').hidden = true; reinitialiser(); $('#accueil').hidden = false; };
$('#copier').onclick = async () => {
  const ok = await navigator.clipboard.writeText(texteBulletin(etat.bulletin)).then(() => true, () => false);
  $('#copier').textContent = ok ? 'Copié' : 'Copie impossible';
  setTimeout(() => { $('#copier').textContent = 'Copier le bulletin'; }, 1800);
};
$('#fermerBulletin').onclick = () => { $('#bulletin').hidden = true; };

/* ---------- Accueil et démarrage ---------- */
$('#cle').value = Board.getCle();
$('#cleVoix').value = Board.getCleVoix();

navigator.mediaDevices?.getUserMedia({ video: true }).then((f) => {
  etat.flux = f;
  $('#pvcam').srcObject = f;
  $('#cam').srcObject = f;
}).catch(() => {
  $('#pv').replaceChildren(avatar('moi', 'ava'));
  $('#cam').replaceWith(avatar('moi', 'ava'));
});

$('#formAccueil').onsubmit = (e) => {
  e.preventDefault();
  const projet = $('#projet').value.trim();
  if (!projet) { $('#projet').focus(); return; }
  Board.setCle($('#cle').value);
  Board.setCleVoix($('#cleVoix').value);
  reinitialiser();
  $('#accueil').hidden = true;
  $('#titreProjet').textContent = projet;
  etat.enCours = true;
  etat.t0 = Date.now();
  $('#timer').textContent = '00:00';
  etat.chrono = setInterval(() => {
    const s = Math.floor((Date.now() - etat.t0) / 1000);
    $('#timer').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }, 1000);
  dire(null, `${AGENTS.map((a) => a.nom).join(', ')} ont rejoint la réunion.`);
  if (!Board.microSupporte) dire(null, 'Reconnaissance vocale indisponible dans ce navigateur : réponds au clavier, ou utilise Chrome.');
  board.demarrer(projet).catch((err) => {
    console.error(err);
    dire(null, `La réunion s’est interrompue : ${err?.message || err}`);
    etat.enCours = false;
    $('#attente').hidden = true;
  });
};
})();
