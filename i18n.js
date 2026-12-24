/* MapperTV language switch: English text is the key, Brazilian Portuguese the value.
   app.js stays in English; this file translates the DOM live. CSP-safe (no inline code). */
(function () {
  'use strict';

  var KEY = 'gs-lang';
  var LANGS = ['en', 'pt-BR'];

  // ---------- dictionary (exact trimmed text -> PT-BR) ----------
  var D = {
    // header
    'Connecting…': 'Conectando…',
    'Language': 'Idioma',
    'Theme': 'Tema',
    '🔴 Live': '🔴 Ao vivo',
    '👀 Watching': '👀 Assistindo',
    '🟢 Ready': '🟢 Pronto',
    'Dark mode': 'Modo escuro',
    'Light mode': 'Modo claro',
    // home
    'Share your screen with game audio. Direct from PC to PC, no account.': 'Compartilhe sua tela com o áudio do jogo. Direto de PC pra PC, sem conta.',
    'Share my screen': 'Compartilhar minha tela',
    'Game window': 'Janela do jogo',
    ': game sound only (recommended)': ': só o som do jogo (recomendado)',
    'Entire screen': 'Tela inteira',
    ': all PC sound': ': todo o som do PC',
    ': video from OBS Virtual Camera, game sound only': ': vídeo da Câmera Virtual do OBS, só o som do jogo',
    // tips (fragments, they concatenate in order)
    'Set the game to': 'Coloque o jogo em',
    'Borderless': 'Borderless',
    '(or Windowed Fullscreen) in its display settings. Real Fullscreen often shows up black.': '(ou Tela cheia em janela) nas configurações de vídeo. A Tela cheia de verdade costuma aparecer preta.',
    'Turn on Windows': 'Ative o Windows no modo',
    'Do Not Disturb': 'Não perturbe',
    '. Your friend sees what you share.': '. Seu amigo vê tudo que você compartilha.',
    'Click': 'Clique em',
    'Start sharing': 'Começar a compartilhar',
    ': pick the game in the': ': escolha o jogo na aba',
    'Window': 'Janela',
    'tab, keep': 'e mantenha',
    'Share audio': 'Compartilhar áudio',
    'on.': 'ligado.',
    ': turn on': ': ative',
    'Also share system audio': 'Também compartilhar áudio do sistema',
    ': click': ': clique em',
    'Start Virtual Camera': 'Iniciar câmera virtual',
    'in OBS first, then pick the game window for its sound.': 'no OBS primeiro e depois escolha a janela do jogo para pegar o som.',
    'Send the code. Anyone with the code joins.': 'Envie o código. Quem tiver o código entra.',
    'Remove': 'Remover',
    'kicks someone.': 'expulsa alguém.',
    'Your fixed codes': 'Seus códigos fixos',
    'All of them work while you share. Up to 5.': 'Todos funcionam enquanto você compartilha. Até 5.',
    'Remove code': 'Remover código',
    'You already have that code. Dashes, O/0 and I/1 count as the same.': 'Você já tem esse código. Traços, O/0 e I/1 contam como iguais.',
    'You can save up to 5 codes. Remove one first.': 'Você pode salvar até 5 códigos. Remova um antes.',
    'You need at least one code. Add a new one first, then remove this one.': 'Você precisa de pelo menos um código. Adicione um novo antes e depois remova este.',
    'None of your codes are working. Click Stop and start again.': 'Nenhum dos seus códigos está funcionando. Clique em Parar e comece de novo.',
    'Change code': 'Trocar código',
    'Watch a friend': 'Assistir um amigo',
    'Your name': 'Seu nome',
    'CODE': 'CÓDIGO',
    'Watch': 'Assistir',
    'Use Chrome or Edge on Windows. Anyone with the code can watch, so only send it to people you trust.': 'Use o Chrome ou o Edge no Windows. Qualquer um com o código pode assistir, então só mande pra quem você confia.',
    // host view
    '● LIVE': '● AO VIVO',
    'Stop sharing': 'Parar de compartilhar',
    'Copy': 'Copiar',
    'Copy code': 'Copiar código',
    'Copied': 'Copiado',
    'Select and copy': 'Selecione e copie',
    'Theatre': 'Modo teatro',
    'Exit theatre': 'Sair do modo teatro',
    'Hide chat': 'Esconder chat',
    'Max quality': 'Qualidade máxima',
    'Max quality for everyone': 'Qualidade máxima para todos',
    'Quality': 'Qualidade',
    'Show chat': 'Mostrar chat',
    'You are live': 'Você está ao vivo',
    'Donation effects': 'Efeitos de doação',
    'Laugh sounds': 'Sons de risada',
    'Read donations aloud': 'Ler doações em voz alta',
    'Game not showing for your friend? In the game, change Display mode from Fullscreen to': 'O jogo não aparece pro seu amigo? No jogo, mude o modo de exibição de Tela cheia para',
    '.': '.',
    'Getting a code…': 'Pegando um código…',
    'Getting your code ready…': 'Preparando seu código…',
    'Live. Waiting for friends to enter your code…': 'Ao vivo. Esperando os amigos digitarem seu código…',
    'Stopped sharing.': 'Compartilhamento encerrado.',
    'Game sound: ON': 'Som do jogo: LIGADO',
    'Game sound: ON (game only)': 'Som do jogo: LIGADO (só o jogo)',
    'Game sound: ON (all PC sound)': 'Som do jogo: LIGADO (todo o som do PC)',
    'Game sound: ON (game only, video from OBS)': 'Som do jogo: LIGADO (só o jogo, vídeo do OBS)',
    'Game sound: OFF. Update Chrome/Edge (141 or newer), pick the game in the Window tab, and keep "Share audio" on. Or use Entire screen.': 'Som do jogo: DESLIGADO. Atualize o Chrome/Edge (141 ou mais novo), escolha o jogo na aba Janela e mantenha "Compartilhar áudio" ligado. Ou use Tela inteira.',
    'Game sound: OFF. Click Stop, Start sharing again, choose Entire screen and turn on "Also share system audio".': 'Som do jogo: DESLIGADO. Clique em Parar, comece a compartilhar de novo, escolha Tela inteira e ative "Também compartilhar áudio do sistema".',
    'Game sound: OFF. Stop, start again and, after OBS is found, pick the game window with "Share audio" on.': 'Som do jogo: DESLIGADO. Pare, comece de novo e, depois que o OBS for encontrado, escolha a janela do jogo com "Compartilhar áudio" ligado.',
    'Game sound stopped. Click Stop and start again to get sound back.': 'O som do jogo parou. Clique em Parar e comece de novo para recuperar o som.',
    'Your code is busy (is another tab sharing?). Click Stop, then "Change code".': 'Seu código está ocupado (outra aba está compartilhando?). Clique em Parar e depois em "Trocar código".',
    'Removed. If they keep coming back: Stop, then "Change code".': 'Removido. Se a pessoa continuar voltando: pare e depois clique em "Trocar código".',
    // viewer view
    'Click for sound': 'Clique para ativar o som',
    'Mute': 'Silenciar',
    'Unmute': 'Ativar som',
    'Volume': 'Volume',
    '⛶ Fullscreen': '⛶ Tela cheia',
    'Leave': 'Sair',
    'Connected, with game sound': 'Conectado, com som do jogo',
    'Connected, but no game sound. Ask your friend to share again with sound on.': 'Conectado, mas sem som do jogo. Peça pro seu amigo compartilhar de novo com o som ligado.',
    'Connection lost, retrying…': 'Conexão perdida, tentando de novo…',
    // donate
    'Donate (fake money)': 'Doar (dinheiro de mentira)',
    'Custom amount': 'Valor personalizado',
    'Message (optional)': 'Mensagem (opcional)',
    'GIF for the 9.999.999 tier (max 5 MB)': 'GIF para o nível de 9.999.999 (máx. 5 MB)',
    'Donate': 'Doar',
    'Soundboard': 'Painel de sons',
    '😂 Laugh sound': '😂 Som de risada',
    'Not connected.': 'Não conectado.',
    'Pick an amount from R$ 1 up.': 'Escolha um valor a partir de R$ 1.',
    'One donation every 4 seconds.': 'Uma doação a cada 4 segundos.',
    'The streamer turned laugh sounds off.': 'O streamer desligou os sons de risada.',
    'Sent! No GIF picked, so it plays the party animation.': 'Enviado! Nenhum GIF escolhido, então toca a animação de festa.',
    'That image is over 5 MB.': 'Essa imagem tem mais de 5 MB.',
    'That file is not a GIF/WebP/PNG/JPEG.': 'Esse arquivo não é GIF/WebP/PNG/JPEG.',
    'That image is too big (max 4096 px per side).': 'Essa imagem é grande demais (máx. 4096 px por lado).',
    'donated': 'doou',
    // chat
    'Chat': 'Chat',
    'Emoji': 'Emoji',
    'Say something…': 'Diga alguma coisa…',
    'Send': 'Enviar',
    // watch flow
    'The code has 6 characters.': 'O código tem 6 caracteres.',
    'Connected. Starting video…': 'Conectado. Iniciando o vídeo…',
    'No answer. Check the code and that your friend is sharing.': 'Sem resposta. Confira o código e se o seu amigo está compartilhando.',
    'Video did not start. Ask your friend to check the share, then try again.': 'O vídeo não iniciou. Peça pro seu amigo conferir o compartilhamento e tente de novo.',
    'Your friend stopped sharing.': 'Seu amigo parou de compartilhar.',
    'Your friend closed the connection.': 'Seu amigo fechou a conexão.',
    'Lost the connection to your friend.': 'Perdeu a conexão com seu amigo.',
    'Your networks blocked a direct connection. Try another network (e.g. phone hotspot) or use Discord.': 'Suas redes bloquearam a conexão direta. Tente outra rede (ex.: roteador do celular) ou use o Discord.',
    'Code not found. Check it, and that your friend has started sharing.': 'Código não encontrado. Confira ele e se o seu amigo já começou a compartilhar.',
    'Your friend removed you.': 'Seu amigo removeu você.',
    // errors / share start
    'Could not load the page scripts. Reload the page.': 'Não deu pra carregar os scripts da página. Recarregue a página.',
    'This browser cannot share the screen. Use Chrome or Edge on Windows.': 'Este navegador não consegue compartilhar a tela. Use o Chrome ou o Edge no Windows.',
    'OBS camera found. Now pick the GAME window so only its sound is sent.': 'Câmera do OBS encontrada. Agora escolha a janela do JOGO para enviar só o som dele.',
    'Sharing was cancelled.': 'Compartilhamento cancelado.',
    'OBS Virtual Camera not found. In OBS, click "Start Virtual Camera" first.': 'Câmera Virtual do OBS não encontrada. No OBS, clique em "Iniciar câmera virtual" primeiro.',
    'Random code': 'Código aleatório',
    'Type your own code': 'Digite seu próprio código',
    'Use this code': 'Usar este código',
    '4-20 letters, numbers or dashes. Anyone who guesses the code can watch, so longer is safer.': '4 a 20 letras, números ou traços. Quem adivinhar o código pode assistir, então quanto maior, mais seguro.',
    'Codes use 4-20 letters, numbers or dashes.': 'O código usa de 4 a 20 letras, números ou traços.',
    'That code looks taken. If someone else uses it, click Stop and pick another code.': 'Esse código parece estar em uso. Se outra pessoa estiver usando, clique em Parar e escolha outro.',
    'That code is taken. Click Stop and pick another code.': 'Esse código está em uso. Clique em Parar e escolha outro.',
    'Favorites': 'Favoritos',
    '☆ Favorite': '☆ Favoritar',
    '⭐ Favorited': '⭐ Favoritado',
    'Remove favorite': 'Remover favorito',
    'Favorites are full (20). Remove one first.': 'Favoritos cheios (20). Remova um antes.',
    // privacy and safety notice
    "Privacy and safety": "Privacidade e segurança",
    "Your stream, chat and GIFs go straight between your PCs, not through us. To connect, the streamer and each viewer can see each other's internet address (IP), and everyone sees the names typed.": "A transmissão, o chat e os GIFs vão direto entre os PCs, sem passar por nós. Para conectar, quem transmite e cada espectador podem ver o endereço de internet (IP) um do outro, e todos veem os nomes digitados.",
    "Codes are matched through the free PeerJS server (0.peerjs.com), which also sees the name you typed, and Google's STUN servers help find your connection, so both see your IP. In Chrome and Edge, donation read-aloud may send the name and message to Microsoft or Google to be spoken.": "Os códigos são conectados pelo servidor gratuito do PeerJS (0.peerjs.com), que também vê o nome que você digitou, e servidores STUN do Google ajudam a achar sua conexão, então ambos veem seu IP. No Chrome e no Edge, a leitura em voz alta das doações pode enviar o nome e a mensagem para a Microsoft ou o Google.",
    "Your codes, the last code you watched, favorites, name and settings are saved in this browser. To erase them, clear this site's data in the browser.": "Seus códigos, o último código que você assistiu, favoritos, nome e configurações ficam salvos neste navegador. Para apagar, limpe os dados deste site no navegador.",
    "This page is hosted on GitHub Pages, so GitHub sees your IP when you open it.": "Esta página fica hospedada no GitHub Pages, então o GitHub vê seu IP quando você a abre.",
    "Donations are fake. No real money is ever sent or charged.": "As doações são de mentira. Nenhum dinheiro de verdade é enviado ou cobrado.",
    "For adults and friends you trust. The streamer can remove viewers and switch off effects, sounds and read-aloud. Viewers can turn off read-aloud too.": "Para adultos e amigos de confiança. Quem transmite pode remover espectadores e desligar efeitos, sons e leitura em voz alta. Espectadores também podem desligar a leitura em voz alta.",
    "Only share or upload content you have the right to use.": "Só compartilhe ou envie conteúdo que você tem direito de usar.",
    "Problem or takedown request?": "Problema ou pedido de remoção?",
    "Open an issue on GitHub": "Abra uma issue no GitHub"
  };

  // ---------- patterns (regex -> function(match) returning PT-BR) ----------
  var P = [
    [/^Watching: (\d+) \/ (\d+)$/, function (m) { return 'Assistindo: ' + m[1] + ' / ' + m[2]; }],
    [/^Watching: (\d+)$/, function (m) { return 'Assistindo: ' + m[1]; }],
    [/^Ready in (\d+)s$/, function (m) { return 'Pronto em ' + m[1] + 's'; }],
    [/^\((\d+) watching\) MapperTV$/, function (m) { return '(' + m[1] + ' assistindo) MapperTV'; }],
    [/^(\d+) friend watching$/, function (m) { return m[1] + ' amigo assistindo'; }],
    [/^(\d+) friends watching$/, function (m) { return m[1] + ' amigos assistindo'; }],
    [/^Easy to guess: ([A-Z0-9-]+)\. Add numbers or make it longer to keep strangers out\.$/, function (m) { return 'Fácil de adivinhar: ' + m[1] + '. Coloque números ou aumente o código para evitar estranhos.'; }],
    [/^New code ready: ([\s\S]+)$/, function (m) { return 'Novo código pronto: ' + m[1]; }],
    [/^Code removed: ([A-Z0-9-]+)$/, function (m) { return 'Código removido: ' + m[1]; }],
    [/^Remove the code ([A-Z0-9-]+)\? It stops working, and friends who use it will need another one\.$/, function (m) { return 'Remover o código ' + m[1] + '? Ele para de funcionar, e os amigos que usam esse código vão precisar de outro.'; }],
    [/^Code (\d+) ••••$/, function (m) { return 'Código ' + m[1] + ' ••••'; }],
    [/^Removed\. To keep them out: Stop, then delete the code they used \(([A-Z0-9-]+|Code \d+ ••••)\) and any other code they know\.$/, function (m) { return 'Removido. Para a pessoa não voltar: pare e depois apague o código que ela usou (' + m[1].replace(/^Code (?=\d)/, 'Código ') + ') e qualquer outro que ela conheça.'; }],
    [/^Your code is still being released from last time… retrying \((\d+)\/(\d+)\)$/, function (m) {
      return 'Seu código ainda está sendo liberado da última vez… tentando de novo (' + m[1] + '/' + m[2] + ')';
    }],
    [/^Connection problem \(([\s\S]*)\)\. Stop and start again\.$/, function (m) { return 'Problema de conexão (' + m[1] + '). Pare e comece de novo.'; }],
    [/^Connection problem \(([\s\S]*)\)\. Try again\.$/, function (m) { return 'Problema de conexão (' + m[1] + '). Tente de novo.'; }],
    [/^Could not start sharing: ([\s\S]*)$/, function (m) { return 'Não foi possível começar a compartilhar: ' + tr(m[1]); }],
    [/^This share already has (\d+) viewers\.$/, function (m) { return 'Essa transmissão já tem ' + m[1] + ' espectadores.'; }],
    [/^Sent (R\$[\s\S]+)!$/, function (m) { return 'Enviado ' + m[1] + '!'; }],
    // chat system lines: only the fixed words change, never the name or message
    [/^(💸 )([\s\S]+?) donated (R\$[\s ]*[\d.,]+)((?::[\s\S]*)?)$/, function (m) { return m[1] + m[2] + ' doou ' + m[3] + m[4]; }],
    [/^(👋 )([\s\S]+) joined$/, function (m) { return m[1] + m[2] + ' entrou'; }],
    [/^(🚪 )([\s\S]+) left$/, function (m) { return m[1] + m[2] + ' saiu'; }],
    [/^(🔊 )([\s\S]+) played a laugh$/, function (m) { return m[1] + m[2] + ' tocou uma risada'; }]
  ];

  var hasOwn = Object.prototype.hasOwnProperty;

  function tr(core) {
    if (hasOwn.call(D, core)) return D[core];
    for (var i = 0; i < P.length; i++) {
      var m = P[i][0].exec(core);
      if (m) return P[i][1](m);
    }
    return core;
  }

  // Translate with surrounding whitespace preserved. Unknown text is returned unchanged.
  function t(str) {
    if (typeof str !== 'string' || !str) return str;
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(str);
    if (!m || !m[2]) return str;
    return m[1] + tr(m[2]) + m[3];
  }

  // ---------- state ----------
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  };

  var saved = store.get(KEY);
  var lang = LANGS.indexOf(saved) >= 0 ? saved :
    (/^pt/i.test(navigator.language || '') ? 'pt-BR' : 'en');
  if (saved !== lang) store.set(KEY, lang); // app.js reads this key for the speech voice

  var I18N = { lang: lang, t: t, apply: apply, set: set };
  window.I18N = I18N;

  var EXCLUDE = '.fav-join, .fx-who, .fx-banner-l2, .fx-p, .chat-name, .chat-text, .person span, .my-code:not(.masked), #langSel, script, style, textarea';
  var ATTRS = ['placeholder', 'title', 'aria-label'];
  var textMap = new WeakMap(); // text node -> { orig, out }
  var attrMap = new WeakMap(); // element -> { attr: { orig, out } }

  function excluded(el) {
    return !!(el && el.closest && el.closest(EXCLUDE));
  }

  function doText(node) {
    if (excluded(node.parentElement)) return;
    var e = textMap.get(node);
    var src = (e && node.data === e.out) ? e.orig : node.data;
    var out = I18N.lang === 'en' ? src : t(src);
    if (out !== node.data) node.data = out;
    if (out !== src || e) textMap.set(node, { orig: src, out: out });
  }

  function doAttr(el, name) {
    if (!el.hasAttribute(name) || excluded(el)) return;
    var cur = el.getAttribute(name);
    var rec = attrMap.get(el);
    var e = rec && rec[name];
    var src = (e && cur === e.out) ? e.orig : cur;
    var out = I18N.lang === 'en' ? src : t(src);
    if (out !== cur) el.setAttribute(name, out);
    if (out !== src || e) {
      if (!rec) { rec = {}; attrMap.set(el, rec); }
      rec[name] = { orig: src, out: out };
    }
  }

  function doElement(el) {
    for (var i = 0; i < ATTRS.length; i++) doAttr(el, ATTRS[i]);
  }

  var titleRec = null;
  function doTitle() {
    var cur = document.title;
    var src = (titleRec && cur === titleRec.out) ? titleRec.orig : cur;
    var out = I18N.lang === 'en' ? src : t(src);
    if (out !== cur) document.title = out;
    if (out !== src || titleRec) titleRec = { orig: src, out: out };
  }

  function apply(root) {
    root = root || document.body;
    if (!root) return;
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var n;
    while ((n = w.nextNode())) doText(n);
    doElement(root);
    var els = root.querySelectorAll('[placeholder],[title],[aria-label]');
    for (var i = 0; i < els.length; i++) doElement(els[i]);
    if (root === document.body) doTitle();
  }

  function set(l) {
    I18N.lang = LANGS.indexOf(l) >= 0 ? l : 'en';
    store.set(KEY, I18N.lang);
    var sel = document.getElementById('langSel');
    if (sel && sel.value !== I18N.lang) sel.value = I18N.lang;
    document.documentElement.lang = I18N.lang;
    apply();
  }

  // ---------- live observers ----------
  function onMutations(list) {
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (m.type === 'characterData') {
        if (m.target.nodeType === 3) doText(m.target);
      } else if (m.type === 'attributes') {
        doAttr(m.target, m.attributeName);
      } else {
        for (var j = 0; j < m.addedNodes.length; j++) apply(m.addedNodes[j]);
      }
    }
  }

  var bodyObs = new MutationObserver(onMutations);
  bodyObs.observe(document.body, {
    childList: true, characterData: true, subtree: true,
    attributes: true, attributeFilter: ATTRS
  });
  var titleEl = document.querySelector('title');
  if (titleEl) new MutationObserver(doTitle).observe(titleEl, { childList: true, characterData: true, subtree: true });

  // ---------- confirm / alert ----------
  var nativeConfirm = window.confirm, nativeAlert = window.alert;
  window.confirm = function (msg) { return nativeConfirm.call(window, t(String(msg == null ? '' : msg))); };
  window.alert = function (msg) { return nativeAlert.call(window, t(String(msg == null ? '' : msg))); };

  // ---------- language selector ----------
  var sel = document.getElementById('langSel');
  if (sel) {
    sel.value = I18N.lang;
    sel.addEventListener('change', function () { set(sel.value); });
  }

  document.documentElement.lang = I18N.lang;
  apply();
})();
