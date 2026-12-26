/* Service worker — app shell offline, amigável a updates, e os avisos (T9). Só ativa em http(s).
   A origem é compartilhada com os outros apps (Brew, Triângulo, Diário, PWR): este SW só mexe nos caches com o
   prefixo 'agenda-shell-' e só procura janelas dentro do escopo dele (…/agenda/). */
const PREFIXO = 'agenda-shell-';
const CACHE = PREFIXO + 'v47';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-any-192.png',
  './icon-any-512.png',
  './apple-touch-icon.png',
  './icon-32.png',
  './badge-96.png'
];
const FONTES = ['fonts.googleapis.com', 'fonts.gstatic.com'];
// A folha de estilo da letra, a mesma do <link> da página. O Google responde a ela ora com um arquivo, ora com outro (é a mesma
// letra): a folha nova junto do arquivo velho deixava o app sem ela fora da internet. Por isso a folha e o arquivo que ela pede
// entram juntos no cache, na instalação, e não são buscados de novo enquanto durar a versão.
const LETRA = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400..600&display=swap';
const ESPERA_LETRA = 8000; // a instalação não fica presa a ela

self.addEventListener('install', e => {
  // Correção final da Onda 3: o que não é GET (os pedidos ao servidor de avisos) nem passa por este service worker; o
  // fetch abaixo já não trata esses pedidos. Passando por aqui, o PUT que o app manda ao sair (keepalive, no pagehide)
  // se perdia numa navegação para fora do app: o Chromium entrega o pedido ao service worker, e a navegação o descarta.
  // Static Routing API (Chrome 123+). Sem ela, ou se a regra for recusada, tudo fica como antes (a instalação segue).
  try {
    if (typeof e.addRoutes === 'function') {
      e.waitUntil(e.addRoutes(['PUT', 'POST', 'DELETE'].map(m => ({ condition: { requestMethod: m }, source: 'network' }))).catch(() => {}));
    }
  } catch (err) { /* sem a API */ }
  // cache:'reload' para não instalar uma cópia velha vinda do cache HTTP
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all([c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))), comPrazo(guardarLetra(c), ESPERA_LETRA)]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(async keys => {
        const velhos = keys.filter(k => k.startsWith(PREFIXO) && k !== CACHE);
        await levarFonte(velhos).catch(() => {});
        await Promise.all(velhos.map(k => caches.delete(k)));
      })
      .then(() => self.clients.claim())
  );
});

// Espera `p` até `ms`; a falha e a demora não derrubam quem espera.
function comPrazo(p, ms) {
  let relogio;
  return Promise.race([p.catch(() => {}), new Promise(r => { relogio = setTimeout(r, ms); })]).finally(() => clearTimeout(relogio));
}

// A folha e o arquivo com o alfabeto do português (os outros vêm quando um texto precisar deles). Primeiro o arquivo: a folha
// nunca fica guardada sem ele.
async function guardarLetra(cache) {
  const folha = await fetch(LETRA);
  const latina = folha.ok && (await folha.clone().text()).split('@font-face').find(b => /U\+0000-00FF/i.test(b));
  const endereco = latina && (latina.match(/url\(["']?(https:\/\/fonts\.gstatic\.com\/[^)"']+)/) || [])[1];
  const arquivo = endereco && await fetch(endereco);
  if (!arquivo || !arquivo.ok) return;
  await cache.put(endereco, arquivo);
  await cache.put(LETRA, folha);
}

// Sem o Google na instalação, a letra já baixada passa do cache velho para o novo: sem isto, a primeira abertura sem internet
// depois de uma atualização sairia com a letra do sistema.
async function levarFonte(velhos) {
  const novo = await caches.open(CACHE);
  if (await novo.match(LETRA)) return;
  for (const k of velhos) {
    const velho = await caches.open(k);
    for (const req of await velho.keys()) {
      if (!FONTES.includes(new URL(req.url).hostname) || !/ibm\+?plex\+?sans|\/l\/font\?/i.test(req.url) || await novo.match(req)) continue;
      const r = await velho.match(req);
      if (r) await novo.put(req, r);
    }
  }
}

// Busca na rede e, se `guardavel(resp)`, grava uma cópia no cache.
// `fim` resolve quando a gravação termina (para e.waitUntil) e nunca rejeita.
function buscar(req, chave, guardavel) {
  let gravando = Promise.resolve();
  const resp = fetch(req).then(r => {
    if (guardavel(r)) {
      const copia = r.clone();
      gravando = caches.open(CACHE).then(c => c.put(chave, copia)).catch(() => {});
    }
    return r;
  });
  const fim = resp.then(() => gravando, () => {});
  return { resp, fim };
}

function doCache(req) {
  return caches.open(CACHE).then(c => c.match(req));
}

// Documento: a cópia guardada, na hora; a rede, por trás, a renova (buscar) para a próxima abertura. Até a v30 a rede vinha
// primeiro, com um prazo de 3 s: com sinal ruim, a tela ficava em branco até lá, com a página inteira já guardada aqui. Uma versão
// nova chega pela instalação deste arquivo, e a página dá lugar a ela (trocarDeVersao, no index.html). Sem cópia → a resposta da
// rede, seja qual for.
async function documento(chave, rede) {
  const hit = (await doCache(chave)) || (await doCache('./index.html'));
  if (hit) return hit;
  const r = await rede.catch(() => Response.error());
  return r.redirected ? Response.redirect(r.url, 302) : r;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const mesmaOrigem = url.origin === location.origin;
  if (!mesmaOrigem && !FONTES.includes(url.hostname)) return;
  const isDoc = mesmaOrigem && (req.mode === 'navigate' || req.destination === 'document' || url.pathname.endsWith('.html'));

  if (isDoc) {
    // cache:'no-cache' revalida com o servidor: um publish novo não fica preso no cache HTTP.
    // (Um Request de navegação não aceita init; por isso a URL.)
    // Sem a query: o texto compartilhado (C1, ?title=&text=&url=) e o alvo de um aviso tocado (T9, ?abrir= e ?dia=)
    // não vão para a rede nem para o cache; a página é a mesma, e offline a navegação com parâmetros cai na cópia
    // guardada.
    const semQuery = url.origin + url.pathname;
    const { resp, fim } = buscar(new Request(semQuery, { cache: 'no-cache', credentials: 'same-origin' }), semQuery,
      r => r.status === 200 && !r.redirected);
    e.waitUntil(fim);
    e.respondWith(documento(semQuery, resp));
    return;
  }

  // A letra: a guardada, sem buscar de novo (LETRA); sem ela, a rede, e fica. Pode vir opaca (status 0).
  if (!mesmaOrigem) {
    const achado = caches.open(CACHE).then(c => c.match(req, { ignoreVary: true }))
      .then(hit => hit ? { resp: hit } : buscar(req, req, r => r.status === 200 || r.type === 'opaque'));
    e.waitUntil(achado.then(a => a.fim));
    e.respondWith(achado.then(a => a.resp).catch(() => Response.error()));
    return;
  }

  // demais GET da mesma origem: stale-while-revalidate, só com 200.
  const { resp, fim } = buscar(req, req, r => r.status === 200);
  e.waitUntil(fim);
  e.respondWith(doCache(req).then(hit => hit || resp.catch(() => Response.error())));
});

// ---- T9: avisos (Web Push), parte 2: o service worker ----
// Contrato: .superpowers/sdd/onda3/avisos-contrato.md (versão 2). O servidor manda um push SEM conteúdo na hora de cada
// aviso; o que mostrar está no espelho que o app grava no IndexedDB agenda-avisos (espelho/'atual' = { versao: 1,
// geradoEm, itens }, os itens de Nucleo.planejarAvisos: { chave, tipo, quando, id?, titulo, corpo, data, inicio? }).
// Toda a lógica fica em AvisosSW: funções puras e os três tratadores, que recebem o ambiente (o banco, o registro, os
// clients, o pushManager, o fetch, o relógio) por parâmetro. Assim os testes (testes/sw.test.mjs) carregam este arquivo
// em Node, como o núcleo é carregado, e rodam os tratadores com simulações.
//  - push: mostra os itens do espelho com quando em [agora − 45 min, agora + 90 s] que ainda não foram mostrados (a
//    loja `mostrados`, podada para os últimos 2 dias), cada um com a sua tag (aviso-<id>, resumo-<dia>, teste). Nada a
//    mostrar (um push repetido, ou de uma agenda antiga): reapresenta em silêncio, com a mesma tag, a notificação da
//    Agenda mais recente que estiver aberta; sem nenhuma aberta, fica o aviso genérico do Chrome (raro, e é o que o
//    Chrome faz quando um push com userVisibleOnly não mostra nada).
//    Correção dos avisos (18/12): depois de mostrar, o recibo. As janelas do app abertas recebem { avisoRecebido }
//    (o "Testar aviso" mostra a 3ª etapa na hora), o banco guarda o último (cfg/'recebido', para o diagnóstico) e o
//    servidor recebe POST /v1/recebido (só tipos e contagens, nunca título), para o app saber, depois, que um aviso com
//    o app fechado chegou. Nada disso atrasa nem impede a notificação.
//  - notificationclick: fecha a notificação, foca a janela do app (se houver) e manda { abrir: id } ou { dia: iso };
//    sem janela, abre "./?abrir=<id>" ou "./?dia=<iso>" (o app limpa a URL antes de tudo).
//  - pushsubscriptionchange: inscreve de novo com a chave pública guardada e faz o PUT (dispositivo, chave, convite, a
//    nova assinatura e os horários do espelho); 2 min depois, o PUT de novo (a corrida rara do servidor, como no app).
//  - 25/12/2026 (AVISOS.md): o aviso que chega tarde e ainda vale aparece (até começar o compromisso; o resumo, por 4 h); o que já
//    não vale diz, em silêncio, que chegou atrasado; o push sem nada a mostrar não vira mais o "atualizado em segundo plano".
//    sync e periodicsync: com o app fechado, os horários que ficaram sem internet vão, e a inscrição que morreu é refeita.
//    message { pedido: 'mostrar' }: a rede de segurança do app aberto, para o push que não veio.
const AvisosSW = (() => {
  const MIN_MS = 60000;
  const DIA_MS = 86400000;
  const ANTES_MS = 45 * MIN_MS;     // o que venceu há até 45 min ainda aparece (o push pode chegar atrasado)
  // e o que vence nos próximos 90 s já aparece: a mesma cobertura do servidor (C + 90 s). Com 2 min, um push mostrava o
  // aviso que pertence ao seguinte, e o seguinte chegava sem nada novo (o Chrome punha "atualizado em segundo plano").
  const DEPOIS_MS = 90 * 1000;
  const GUARDA_MS = 2 * DIA_MS;     // `mostrados` lembra os últimos 2 dias
  const ATRASO_MIN = 240;           // até 4 h de atraso o servidor ainda entrega (`atraso`, no PUT), e daqui sai algo que preste
  const GUARDA_HISTORICO_MS = 7 * DIA_MS;
  const LIMITE_HISTORICO = 60;
  const HORIZONTE_MS = 35 * DIA_MS; // os horários do PUT: estritamente no futuro e até agora + 35 dias
  const LIMITE_HORARIOS = 500;
  const SEGUNDO_PUT_MS = 2 * MIN_MS;
  const ICONE = 'icon-any-192.png'; // relativos ao sw.js: …/agenda/icon-any-192.png
  const BADGE = 'badge-96.png';
  const TIPOS = ['aviso', 'resumo', 'teste'];
  const RE_ISO = /^\d{4}-\d{2}-\d{2}$/;
  const RE_DISPOSITIVO = /^[0-9a-f]{32}$/;
  const RE_CHAVE = /^[0-9a-f]{64}$/;
  const RE_CONVITE = /^[A-Za-z0-9_-]{22,64}$/;
  const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const ehObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
  const p2 = (n) => String(n).padStart(2, '0');
  const porQuando = (a, b) => a.quando - b.quando || (a.chave < b.chave ? -1 : a.chave > b.chave ? 1 : 0);

  // ---- push: o que mostrar ----
  // Um item do espelho que dá para mostrar: chave, tipo conhecido, quando e título; o aviso precisa do id (a tag e o
  // clique) e o resumo, do dia.
  function itemValido(i) {
    if (!ehObj(i) || typeof i.chave !== 'string' || !i.chave || !TIPOS.includes(i.tipo) || !Number.isFinite(i.quando) || typeof i.titulo !== 'string') return false;
    if (i.tipo === 'aviso') return typeof i.id === 'string' && !!i.id;
    if (i.tipo === 'resumo') return typeof i.data === 'string' && RE_ISO.test(i.data);
    return true;
  }
  // Até quando o item ainda serve: 45 min depois da hora dele; o aviso, até o compromisso começar (ou a hora de sair); o resumo, 4 h.
  function valeAte(i) {
    const fim = i.quando + ANTES_MS;
    return i.tipo === 'aviso' && Number.isFinite(i.inicio) ? Math.max(fim, i.inicio) : i.tipo === 'resumo' ? i.quando + ATRASO_MIN * MIN_MS : fim;
  }
  function porMostrar(espelho, mostrados, serve) {
    if (!ehObj(espelho) || !Array.isArray(espelho.itens)) return [];
    const vistas = new Set((mostrados || []).filter(ehObj).map((m) => m.chave));
    const out = [];
    for (const i of espelho.itens) {
      if (!itemValido(i) || vistas.has(i.chave) || !serve(i)) continue;
      vistas.add(i.chave);
      out.push(i);
    }
    return out.sort(porQuando);
  }
  // Os itens a mostrar agora: os do espelho que já venceram (ou vencem em 90 s) e ainda servem, cuja chave não está em `mostrados`
  // (os registros { chave, quando, em }), sem chave repetida, em ordem de quando (e de chave).
  function aMostrar(espelho, mostrados, agora) {
    return porMostrar(espelho, mostrados, (i) => i.quando <= agora + DEPOIS_MS && valeAte(i) >= agora);
  }
  // Os avisos que ninguém viu e já não servem: o celular ficou sem rede além da hora. Só os que cabem no atraso aceito.
  function perdidos(espelho, mostrados, agora) {
    return porMostrar(espelho, mostrados, (i) => i.tipo === 'aviso' && valeAte(i) < agora && i.quando >= agora - ATRASO_MIN * MIN_MS);
  }
  function tagDe(i) { return i.tipo === 'aviso' ? 'aviso-' + i.id : i.tipo === 'resumo' ? 'resumo-' + i.data : 'teste'; }
  // O resumo da noite leva também o dia que termina (`noite`): o toque abre o "Fechar o dia".
  const ehDia = (x) => typeof x === 'string' && RE_ISO.test(x);
  function dadosDe(i) { return i.tipo === 'aviso' ? { id: i.id } : i.tipo === 'resumo' ? Object.assign({ dia: i.data }, ehDia(i.noite) ? { noite: i.noite } : null) : {}; }

  // O relativo do corpo, dito na hora em que o aviso aparece: o mesmo texto de Nucleo.relativoAviso ("agora", "em 30
  // min", "em 1 h 30 min" até 6 h antes, "hoje às 20:00", "amanhã às 08:00", "sex 18 às 08:00").
  function duracao(min) {
    if (min < 60) return min + ' min';
    if (min % 1440 === 0) { const d = min / 1440; return d + (d === 1 ? ' dia' : ' dias'); }
    const h = Math.floor(min / 60), r = min % 60;
    return h + ' h' + (r ? ' ' + r + ' min' : '');
  }
  const isoDe = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
  const meiaNoite = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d).getTime(); };
  function relativo(inicio, agora) {
    const min = Math.round((inicio - agora) / MIN_MS);
    if (min <= 0) return 'agora';
    if (min < 360) return 'em ' + duracao(min);
    const n = Math.round((meiaNoite(isoDe(inicio)) - meiaNoite(isoDe(agora))) / DIA_MS);
    const d = new Date(inicio), h = p2(d.getHours()) + ':' + p2(d.getMinutes());
    if (n === 0) return 'hoje às ' + h;
    if (n === 1) return 'amanhã às ' + h;
    return DIAS[d.getDay()] + ' ' + d.getDate() + ' às ' + h;
  }
  // O corpo como ele deve aparecer agora. No aviso, o relativo (o último trecho, depois do último " · ") foi dito para
  // a hora planejada; um push que chega atrasado (até 45 min) ou adiantado (até 2 min) o diz de novo para agora, com o
  // início do compromisso (`inicio`). Sem o `inicio`, o corpo vai como veio.
  function corpoNaHora(i, agora) {
    const corpo = typeof i.corpo === 'string' ? i.corpo : '';
    if (i.tipo !== 'aviso' || !Number.isFinite(i.inicio)) return corpo;
    const k = corpo.lastIndexOf(' · ');
    return (k >= 0 ? corpo.slice(0, k + 3) : '') + relativo(i.inicio, agora);
  }
  // { titulo, opcoes } do showNotification: a tag do item, data { id } (aviso) ou { dia } (resumo), o ícone do app, o
  // badge monocromático e a hora do aviso. renotify: um aviso novo com a tag de outro ainda na bandeja (o compromisso
  // mudou de hora) toca e vibra de novo, em vez de trocar o texto em silêncio.
  // O Chrome do Android põe em todo aviso de site um "Cancelar inscrição", que com um toque retira a permissão e cala a agenda inteira; sozinho ali,
  // ele parecia o jeito de fechar. "Já vi" é esse jeito.
  const ACOES = [{ action: 'visto', title: 'Já vi' }];
  function notificacaoDe(i, agora) {
    return {
      titulo: i.titulo || 'Agenda',
      opcoes: { body: corpoNaHora(i, agora), tag: tagDe(i), data: dadosDe(i), icon: ICONE, badge: BADGE, timestamp: i.quando, renotify: true, silent: false, lang: 'pt-BR', dir: 'ltr', actions: ACOES },
    };
  }
  // O que chegou tarde demais: diz a hora que era, em silêncio.
  function notificacaoAtrasada(i) {
    const h = new Date(Number.isFinite(i.inicio) ? i.inicio : i.quando);
    return {
      titulo: i.titulo || 'Agenda',
      opcoes: { body: 'Era às ' + p2(h.getHours()) + ':' + p2(h.getMinutes()) + '. Este aviso chegou atrasado.', tag: tagDe(i), data: dadosDe(i), icon: ICONE, badge: BADGE, timestamp: i.quando, silent: true, renotify: false, lang: 'pt-BR', dir: 'ltr', actions: ACOES },
    };
  }
  // O push que não tinha mais o que avisar (feito, apagado ou já mostrado): o Chrome exige uma notificação, e poria a dele
  // ("atualizado em segundo plano"). Esta passa em silêncio e sai sozinha.
  const EM_DIA = { titulo: 'Agenda em dia', opcoes: { body: 'Nada para avisar agora.', tag: 'agenda-em-dia', icon: ICONE, badge: BADGE, silent: true, lang: 'pt-BR', dir: 'ltr' } };
  // As chaves de `mostrados` a tirar: as de mais de 2 dias (pelo quando e pela hora em que apareceu) e os registros
  // estragados. registros: [{ chave (a da loja), valor }].
  function paraPodar(registros, agora) {
    const limite = agora - GUARDA_MS;
    return (registros || []).filter((r) => {
      const v = r && r.valor;
      if (!ehObj(v) || v.chave !== r.chave) return true;
      return Math.max(Number.isFinite(v.quando) ? v.quando : -Infinity, Number.isFinite(v.em) ? v.em : -Infinity) < limite;
    }).map((r) => r.chave);
  }
  // A notificação da Agenda mais recente entre as abertas (pela hora; no empate, a última da lista). Só as nossas tags:
  // o aviso genérico do Chrome não volta.
  function ehDaAgenda(n) { return !!n && typeof n.tag === 'string' && (n.tag.startsWith('aviso-') || n.tag.startsWith('resumo-') || n.tag === 'teste'); }
  function maisRecente(notificacoes) {
    let r = null;
    for (const n of notificacoes || []) if (ehDaAgenda(n) && (!r || (n.timestamp || 0) >= (r.timestamp || 0))) r = n;
    return r;
  }
  // A mesma notificação, de novo, em silêncio (a mesma tag a troca no lugar, sem tocar nem vibrar).
  function reapresentacao(n) {
    const o = { body: n.body || '', tag: n.tag, data: n.data === undefined ? null : n.data, silent: true, renotify: false };
    for (const k of ['icon', 'badge', 'timestamp', 'lang', 'dir']) if (n[k] !== undefined && n[k] !== '') o[k] = n[k];
    if (n.actions && n.actions.length) o.actions = Array.from(n.actions, ({ action, title }) => ({ action, title }));
    return { titulo: n.title || 'Agenda', opcoes: o };
  }
  // O push chegou: lê o espelho e `mostrados`, mostra o que é devido agora, marca o que mostrou e poda os velhos.
  // amb: { banco: { lerEspelho, lerMostrados, marcar }, registro: { showNotification, getNotifications }, agora, local }. local: não
  // foi um push, foi o app aberto que pediu: só os compromissos que já venceram, e sem nada a mostrar não faz nada. Os 90 s de antecedência são
  // do push: com eles aqui, abrir a Agenda perto da hora fazia o aviso tocar cedo, e o push chegava sem nada novo.
  // Nunca rejeita (o Chrome trataria como falha). Devolve o que fez, para os testes e para o histórico (itens).
  const resumido = (i) => ({ chave: i.chave, quando: i.quando, tipo: i.tipo, titulo: i.titulo });
  async function tratarPush(amb) {
    const { banco, registro, agora, local } = amb;
    const [espelho, registros] = await Promise.all([
      banco.lerEspelho().catch((e) => { console.warn('Agenda: não consegui ler o espelho dos avisos', e); return null; }),
      banco.lerMostrados().catch((e) => { console.warn('Agenda: não consegui ler os avisos mostrados', e); return []; }),
    ]);
    const lista = Array.isArray(registros) ? registros : [], vistos = lista.map((r) => r && r.valor);
    const mostrou = [];
    for (const i of aMostrar(espelho, vistos, agora)) {
      if (local && (i.tipo !== 'aviso' || i.quando > agora)) continue;
      const n = notificacaoDe(i, agora);
      try {
        await registro.showNotification(n.titulo, n.opcoes);
        mostrou.push(i);
      } catch (e) { console.warn('Agenda: não consegui mostrar o aviso', e); }
    }
    const tarde = mostrou.length || local ? [] : perdidos(espelho, vistos, agora);
    const novos = mostrou.concat(tarde).map((i) => ({ chave: i.chave, quando: i.quando, em: agora }));
    const velhas = paraPodar(lista, agora);
    if (novos.length || velhas.length) {
      try { await banco.marcar(novos, velhas); } catch (e) { console.warn('Agenda: não consegui marcar os avisos mostrados', e); }
    }
    if (mostrou.length) {
      const teste = mostrou.find((i) => i.tipo === 'teste');
      return { mostrou: mostrou.map((i) => i.chave), podou: velhas, tipos: [...new Set(mostrou.map((i) => i.tipo))], teste: teste ? teste.chave : null, itens: mostrou.map(resumido) };
    }
    if (local) return { mostrou: [], podou: velhas };
    if (tarde.length) {
      const n = notificacaoAtrasada(tarde[tarde.length - 1]);
      try {
        await registro.showNotification(n.titulo, n.opcoes);
        return { mostrou: [], podou: velhas, atrasados: tarde.map(resumido) };
      } catch (e) { console.warn('Agenda: não consegui mostrar o aviso atrasado', e); }
    }
    let abertas = [];
    try { abertas = await registro.getNotifications(); } catch (e) { abertas = []; }
    const n = maisRecente(abertas);
    if (n) {
      const r = reapresentacao(n);
      try {
        await registro.showNotification(r.titulo, r.opcoes);
        return { mostrou: [], podou: velhas, reapresentou: n.tag };
      } catch (e) { console.warn('Agenda: não consegui reapresentar o aviso', e); }
    }
    try {
      await registro.showNotification(EM_DIA.titulo, EM_DIA.opcoes);
      for (const a of await registro.getNotifications({ tag: EM_DIA.opcoes.tag })) if (a && a.tag === EM_DIA.opcoes.tag && typeof a.close === 'function') a.close();
    } catch (e) { /* sem permissão: não há o que mostrar */ }
    return { mostrou: [], podou: velhas, generico: true };
  }

  // ---- o histórico deste aparelho (25/12/2026) ----
  // O que cada push fez aqui, para o app dizer qual aviso apareceu e qual ficou sem confirmação. Fica só no aparelho (tem título).
  function chegadaDe(res, agora, local) {
    const r = ehObj(res) ? res : {};
    const limpos = (l) => (Array.isArray(l) ? l.filter(ehObj).slice(0, 20) : []);
    return { em: Math.round(agora), itens: limpos(r.itens), atrasados: limpos(r.atrasados), nada: r.generico === true || !!r.reapresentou, local: !!local };
  }
  function juntarChegada(lista, nova, agora) {
    return (Array.isArray(lista) ? lista : []).filter((c) => ehObj(c) && Number.isFinite(c.em) && c.em > agora - GUARDA_HISTORICO_MS).concat(nova).slice(-LIMITE_HISTORICO);
  }

  // ---- o recibo do push ----
  // O que o aparelho diz que recebeu, a partir do que tratarPush devolveu: os tipos mostrados, quantos, a chave do teste
  // (se um teste apareceu), se ficou o aviso genérico do Chrome (nada a mostrar) e a hora do aparelho. Nunca título.
  const RE_TESTE = /^teste[A-Za-z0-9@_-]{0,40}$/;
  function reciboDe(res, agora) {
    const r = ehObj(res) ? res : {};
    const tipos = Array.isArray(r.tipos) ? r.tipos.filter((t) => TIPOS.includes(t)) : [];
    return {
      tipos,
      mostrou: Array.isArray(r.mostrou) ? Math.min(r.mostrou.length, 50) : 0,
      teste: typeof r.teste === 'string' && RE_TESTE.test(r.teste) ? r.teste : null,
      generico: r.generico === true,
      emAparelho: Math.round(agora),
    };
  }
  // Depois do push: avisa as janelas do app abertas ({ avisoRecebido: recibo }), guarda o recibo no banco (o último) e
  // manda ao servidor (POST /v1/recebido, com a identidade da configuração ligada e um prazo). Cada passo por conta
  // própria: um que falha não impede os outros. Nunca rejeita. Devolve o status do POST (0 sem resposta, null sem
  // mandar), para os testes.
  // amb: { recibo, banco: { lerCfg, gravarRecibo }, clients, escopo, pedir (o fetch), prazoMs }.
  async function confirmarRecebimento(amb) {
    const { recibo, banco, clients, escopo, pedir } = amb;
    const prazoMs = Number.isFinite(amb.prazoMs) ? amb.prazoMs : 8000;
    try {
      const lista = clients && typeof clients.matchAll === 'function' ? await clients.matchAll({ type: 'window', includeUncontrolled: true }) : [];
      for (const c of lista || []) {
        if (c && typeof c.url === 'string' && c.url.startsWith(escopo) && typeof c.postMessage === 'function') {
          try { c.postMessage({ avisoRecebido: recibo }); } catch (e) { /* a janela fechou no meio */ }
        }
      }
    } catch (e) { /* sem janelas */ }
    try { if (banco && typeof banco.gravarRecibo === 'function') await banco.gravarRecibo(recibo); } catch (e) { console.warn('Agenda: não consegui guardar o recibo do aviso', e); }
    let cfg = null;
    try { cfg = banco && typeof banco.lerCfg === 'function' ? await banco.lerCfg() : null; } catch (e) { cfg = null; }
    if (!cfgUtil(cfg) || typeof pedir !== 'function') return null;
    const corpo = { dispositivo: cfg.dispositivo, chave: cfg.chave, tipos: recibo.tipos, mostrou: recibo.mostrou, teste: recibo.teste, generico: recibo.generico, emAparelho: recibo.emAparelho };
    let prazo = null;
    try {
      const r = await Promise.race([
        pedir(cfg.servidor.replace(/\/+$/, '') + '/v1/recebido', {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo),
          cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
        }),
        new Promise((resolve) => { prazo = setTimeout(resolve, prazoMs, null); }),
      ]);
      return r && Number.isInteger(r.status) ? r.status : 0;
    } catch (e) { return 0; } finally { clearTimeout(prazo); }
  }

  // ---- notificationclick ----
  // { abrir: id } (aviso), { dia: iso } (resumo; o da noite, também com `noite`) ou null (o teste, ou dados estranhos: só
  // abre o app).
  function alvoDoClique(d) {
    if (!ehObj(d)) return null;
    if (typeof d.id === 'string' && d.id) return { abrir: d.id };
    if (ehDia(d.dia)) return Object.assign({ dia: d.dia }, ehDia(d.noite) ? { noite: d.noite } : null);
    return null;
  }
  // "./?abrir=<id>", "./?dia=<iso>" ou "./", no escopo do app.
  function urlDoAlvo(alvo, escopo) {
    const rel = !alvo ? './' : alvo.abrir ? './?abrir=' + encodeURIComponent(alvo.abrir) : './?dia=' + alvo.dia + (alvo.noite ? '&noite=' + alvo.noite : '');
    return new URL(rel, escopo).href;
  }
  // A janela do app entre as da origem (que é compartilhada: Brew, Triângulo… ficam de fora pelo escopo): a focada, a
  // visível ou a usada por último (matchAll as devolve nessa ordem).
  function janelaDoApp(lista, escopo) {
    const doApp = (lista || []).filter((c) => c && typeof c.url === 'string' && c.url.startsWith(escopo) && c.frameType !== 'nested');
    return doApp.find((c) => c.focused) || doApp.find((c) => c.visibilityState === 'visible') || doApp[0] || null;
  }
  // amb: { notificacao, clients, escopo }. Foca a janela do app e manda o alvo; sem janela (ou sem conseguir focá-la),
  // abre o app no alvo.
  async function tratarClique(amb) {
    const { notificacao, acao, clients, escopo } = amb;
    if (acao === 'visto') return { visto: true };
    const alvo = alvoDoClique(notificacao && notificacao.data);
    let lista = [];
    try { lista = await clients.matchAll({ type: 'window', includeUncontrolled: true }); } catch (e) { lista = []; }
    const janela = janelaDoApp(lista, escopo);
    if (janela) {
      try {
        const focada = (await janela.focus()) || janela;
        if (alvo) focada.postMessage(alvo);
        return { focou: focada.url, alvo };
      } catch (e) { console.warn('Agenda: não consegui focar a janela do app', e); }
    }
    const url = urlDoAlvo(alvo, escopo);
    try { await clients.openWindow(url); } catch (e) { console.warn('Agenda: não consegui abrir o app', e); }
    return { abriu: url, alvo };
  }

  // ---- a agenda dividida com outro aparelho (22/12/2026) ----
  // O que foi marcado ou apagado no computador, com o app daqui fechado: ele deixa no servidor, trancado, o espelho deste
  // aparelho (Tranca.trancar no index.html: 12 bytes de iv e o AES-GCM, em base64url, com 'espelho:<dispositivo>' por rótulo).
  // Vale o mais novo dos dois; o teste, que só existe aqui, continua. Sem rede, sem a ligação ou sem conseguir abrir, o daqui.
  // amb: { banco: { lerEspelho, lerCfg, lerCofre }, pedir (o fetch), subtle, prazoMs }.
  async function espelhoDaVez(amb) {
    const { banco, pedir, subtle } = amb;
    const prazoMs = Number.isFinite(amb.prazoMs) ? amb.prazoMs : 4000; // o aviso não espera mais do que isso pela rede
    const daqui = await banco.lerEspelho();
    let prazo = 0;
    try {
      const [cofre, cfg] = await Promise.all([banco.lerCofre(), banco.lerCfg()]);
      if (!ehObj(cofre) || !cfgUtil(cfg)) return daqui;
      const ctl = typeof AbortController === 'function' ? new AbortController() : null;
      const demorou = new Promise((_, nao) => { prazo = setTimeout(() => { nao(new Error('prazo')); if (ctl) ctl.abort(); }, prazoMs); });
      const r = await Promise.race([demorou, pedir(cfg.servidor + '/v1/cofre/espelho', {
        method: 'POST', headers: { 'content-type': 'application/json' }, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
        signal: ctl ? ctl.signal : undefined, body: JSON.stringify({ cofre: cofre.cofre, acesso: cofre.acesso, dispositivo: cfg.dispositivo }),
      }).then((x) => (x.ok ? x.json() : null))]);
      const b = r && deB64url(r.corpo);
      if (!b || b.length < 13) return daqui;
      const texto = await subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: new TextEncoder().encode('espelho:' + cfg.dispositivo) }, cofre.chave, b.slice(12));
      const deLa = JSON.parse(new TextDecoder().decode(texto));
      if (!ehObj(deLa) || !Array.isArray(deLa.itens) || (ehObj(daqui) && !(deLa.geradoEm > daqui.geradoEm))) return daqui;
      const testes = ehObj(daqui) && Array.isArray(daqui.itens) ? daqui.itens.filter((i) => ehObj(i) && i.tipo === 'teste') : [];
      return Object.assign({}, deLa, { itens: deLa.itens.concat(testes) });
    } catch (e) {
      console.warn('Agenda: fico com o espelho deste aparelho (' + (e && e.message) + ')');
      return daqui;
    } finally { clearTimeout(prazo); }
  }

  // ---- pushsubscriptionchange ----
  const ABC_B64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  // base64url → Uint8Array (o mesmo de Nucleo.deB64url); null se não for base64url.
  function deB64url(s) {
    if (typeof s !== 'string' || !/^[A-Za-z0-9_-]*={0,2}$/.test(s)) return null;
    const t = s.replace(/=+$/, '');
    if (t.length % 4 === 1) return null;
    const out = new Uint8Array(Math.floor(t.length * 3 / 4));
    let buf = 0, bits = 0, j = 0;
    for (const ch of t) {
      buf = (buf << 6) | ABC_B64URL.indexOf(ch);
      bits += 6;
      if (bits >= 8) { bits -= 8; out[j++] = (buf >> bits) & 255; buf &= (1 << bits) - 1; }
    }
    return out;
  }
  // A configuração do IndexedDB (cfg/'atual' = { versao, ativo, servidor, chavePublica, dispositivo, chave, convite })
  // serve para refazer a assinatura e o PUT: ligada, com o servidor, a chave pública P-256 e a identidade.
  function cfgUtil(c) {
    if (!ehObj(c) || c.ativo !== true || typeof c.servidor !== 'string' || !/^https?:\/\/[^/]/.test(c.servidor)) return false;
    const k = deB64url(c.chavePublica);
    return !!k && k.length === 65 && k[0] === 4 && typeof c.dispositivo === 'string' && RE_DISPOSITIVO.test(c.dispositivo) &&
      typeof c.chave === 'string' && RE_CHAVE.test(c.chave);
  }
  // Os horários do PUT a partir do espelho (a regra de Nucleo.horariosParaEnviar): os quando dos itens que não são
  // teste (o teste agendado, "com o app fechado", vai), estritamente no futuro e até agora + 35 dias, sem repetidos,
  // em ordem.
  function horariosDoEspelho(espelho, agora) {
    const s = new Set();
    for (const i of ehObj(espelho) && Array.isArray(espelho.itens) ? espelho.itens : []) {
      if (ehObj(i) && (i.tipo !== 'teste' || i.agendado === true) && Number.isSafeInteger(i.quando) && i.quando > agora && i.quando <= agora + HORIZONTE_MS) s.add(i.quando);
    }
    return [...s].sort((a, b) => a - b).slice(0, LIMITE_HORARIOS);
  }
  // A assinatura que vai ao servidor, de PushSubscription.toJSON() (o mesmo de Nucleo.assinaturaDoPush).
  function assinaturaDe(j) {
    if (!ehObj(j) || typeof j.endpoint !== 'string' || !j.endpoint || !ehObj(j.keys) ||
      typeof j.keys.p256dh !== 'string' || !j.keys.p256dh || typeof j.keys.auth !== 'string' || !j.keys.auth) return null;
    return { endpoint: j.endpoint, keys: { p256dh: j.keys.p256dh, auth: j.keys.auth } };
  }
  // O corpo do PUT, campo a campo (o de Nucleo.corpoPut): nunca título, anotação, categoria ou lugar.
  function corpoPut(cfg, assinatura, horarios) {
    const c = { dispositivo: cfg.dispositivo, chave: cfg.chave };
    if (typeof cfg.convite === 'string' && RE_CONVITE.test(cfg.convite)) c.convite = cfg.convite;
    c.assinatura = { endpoint: assinatura.endpoint, keys: { p256dh: assinatura.keys.p256dh, auth: assinatura.keys.auth } };
    c.horarios = horarios.slice();
    c.atraso = ATRASO_MIN;
    return c;
  }
  // A assinatura nova: a que o navegador já fez (newSubscription, se não é a velha); senão, a atual, se não é a velha
  // (o navegador pode já ter trocado: cancelá-la derrubaria uma assinatura boa); a velha sai e uma nova é feita com a
  // chave pública guardada (inscrever de novo).
  async function novaAssinatura(cfg, pushManager, evento) {
    const nova = evento && evento.newSubscription;
    const velha = evento && evento.oldSubscription;
    if (nova && typeof nova.toJSON === 'function' && (!velha || nova.endpoint !== velha.endpoint)) return nova;
    let atual = null;
    try { atual = await pushManager.getSubscription(); } catch (e) { atual = null; }
    if (atual && velha && atual.endpoint === velha.endpoint) {
      try { await atual.unsubscribe(); } catch (e) { /* segue: o subscribe faz outra */ }
      atual = null;
    }
    if (atual && typeof atual.toJSON === 'function') return atual;
    return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deB64url(cfg.chavePublica) });
  }
  // amb: { banco: { lerCfg, lerEspelho }, pushManager, pedir (o fetch), evento, relogio (Date.now), dormir(ms) }.
  // Devolve o que fez (os status dos PUTs; 0 é sem resposta), para os testes. Nunca rejeita.
  async function tratarTrocaDeAssinatura(amb) {
    const { banco, pushManager, pedir, evento, relogio, dormir } = amb;
    let cfg = null;
    try { cfg = await banco.lerCfg(); } catch (e) { cfg = null; }
    if (!cfgUtil(cfg)) return { feito: false, motivo: 'desligados' };
    let sub;
    try { sub = await novaAssinatura(cfg, pushManager, evento); } catch (e) {
      console.warn('Agenda: não consegui refazer a assinatura dos avisos', e);
      return { feito: false, motivo: 'assinatura' };
    }
    const assinatura = assinaturaDe(sub && typeof sub.toJSON === 'function' ? sub.toJSON() : null);
    if (!assinatura) return { feito: false, motivo: 'assinatura' };
    const status = [];
    let assinaturaVez = assinatura;
    for (let vez = 0; vez < 2; vez++) {
      if (vez) {
        await dormir(SEGUNDO_PUT_MS);
        // o segundo PUT lê de novo a configuração e a assinatura: desligados nesse meio-tempo, ou sem assinatura, nada
        try { cfg = await banco.lerCfg(); } catch (e) { cfg = null; }
        if (!cfgUtil(cfg)) break;
        let atual = null;
        try { atual = await pushManager.getSubscription(); } catch (e) { atual = null; }
        const a = assinaturaDe(atual && typeof atual.toJSON === 'function' ? atual.toJSON() : null);
        if (!a) break;
        assinaturaVez = a;
      }
      let espelho = null;
      try { espelho = await banco.lerEspelho(); } catch (e) { espelho = null; }
      const corpo = corpoPut(cfg, assinaturaVez, horariosDoEspelho(espelho, relogio()));
      try {
        const r = await pedir(cfg.servidor.replace(/\/+$/, '') + '/v1/dispositivo', {
          method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo),
          cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
        });
        status.push(r.status);
      } catch (e) { status.push(0); }
    }
    return { feito: true, endpoint: assinatura.endpoint, status };
  }

  // ---- com o app fechado: sync e periodicsync (25/12/2026) ----
  // A internet voltou, ou o navegador deu a vez: confere se o aparelho continua inscrito (se não, inscreve de novo) e manda os horários do
  // espelho que vale (o mais novo entre o daqui e o que o outro aparelho deixou: mandar o velho apagaria o que foi marcado lá).
  // amb: { banco: { lerCfg, lerEspelho, gravarReposto }, pushManager, permissao, pedir, relogio }. { feito, nova, status }.
  async function reporHorarios(amb) {
    const { banco, pushManager, permissao, pedir, relogio } = amb;
    let cfg = null;
    try { cfg = await banco.lerCfg(); } catch (e) { cfg = null; }
    if (!cfgUtil(cfg)) return { feito: false, motivo: 'desligados' };
    let sub = null, nova = false;
    try {
      sub = await pushManager.getSubscription();
      if (!sub && permissao === 'granted') { sub = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deB64url(cfg.chavePublica) }); nova = true; }
    } catch (e) { console.warn('Agenda: não consegui conferir a assinatura dos avisos', e); }
    const assinatura = assinaturaDe(sub && typeof sub.toJSON === 'function' ? sub.toJSON() : null);
    if (!assinatura) return { feito: false, motivo: 'assinatura' };
    let espelho = null;
    try { espelho = await banco.lerEspelho(); } catch (e) { espelho = null; }
    if (!ehObj(espelho)) return { feito: false, motivo: 'espelho' }; // sem saber os horários, mandar uma lista vazia apagaria os que estão lá
    let status = 0;
    try {
      const r = await pedir(cfg.servidor.replace(/\/+$/, '') + '/v1/dispositivo', {
        method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign(corpoPut(cfg, assinatura, horariosDoEspelho(espelho, relogio())), nova ? { volta: 'fundo' } : null)),
        cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
      });
      status = r.status;
    } catch (e) { status = 0; }
    const res = { feito: status >= 200 && status < 300, nova, status };
    try { if (typeof banco.gravarReposto === 'function') await banco.gravarReposto(Object.assign({ em: relogio() }, res)); } catch (e) { /* é só o diagnóstico */ }
    return res;
  }

  return Object.freeze({
    ANTES_MS, DEPOIS_MS, GUARDA_MS, SEGUNDO_PUT_MS, ATRASO_MIN, ICONE, BADGE, EM_DIA,
    valeAte, perdidos, notificacaoAtrasada, chegadaDe, juntarChegada, reporHorarios,
    itemValido, aMostrar, tagDe, dadosDe, relativo, corpoNaHora, notificacaoDe, paraPodar, maisRecente, reapresentacao, tratarPush, espelhoDaVez,
    reciboDe, confirmarRecebimento,
    alvoDoClique, urlDoAlvo, janelaDoApp, tratarClique,
    deB64url, cfgUtil, horariosDoEspelho, assinaturaDe, corpoPut, tratarTrocaDeAssinatura,
  });
})();

// O IndexedDB dos avisos, aberto como o app o abre (versão 1, criando as três lojas que faltarem: um banco criado sem
// elas quebraria o app). Cada operação abre, usa e fecha (nada fica preso entre um evento e outro).
const BancoSW = (() => {
  const BANCO = 'agenda-avisos';
  const LOJAS = ['cfg', 'espelho', 'mostrados'];
  function abrir() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') { reject(new Error('indexeddb')); return; }
      let req;
      try { req = indexedDB.open(BANCO, 1); } catch (e) { reject(e); return; }
      req.onupgradeneeded = () => { for (const l of LOJAS) if (!req.result.objectStoreNames.contains(l)) req.result.createObjectStore(l); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('indexeddb'));
      req.onblocked = () => reject(new Error('indexeddb'));
    });
  }
  // fn(tx) faz os pedidos e devolve uma função que lê o resultado quando a transação termina.
  async function transacao(lojas, modo, fn) {
    const db = await abrir();
    try {
      return await new Promise((resolve, reject) => {
        let ler = () => undefined;
        const tx = db.transaction(lojas, modo);
        tx.oncomplete = () => resolve(ler());
        tx.onerror = () => reject(tx.error || new Error('indexeddb'));
        tx.onabort = () => reject(tx.error || new Error('indexeddb'));
        ler = fn(tx) || ler;
      });
    } finally { db.close(); }
  }
  const lerAtual = (loja) => transacao([loja], 'readonly', (tx) => { const q = tx.objectStore(loja).get('atual'); return () => (q.result === undefined ? null : q.result); });
  return Object.freeze({
    lerCfg: () => lerAtual('cfg'),
    lerEspelho: () => lerAtual('espelho'),
    lerCofre: () => transacao(['cfg'], 'readonly', (tx) => { const q = tx.objectStore('cfg').get('cofre'); return () => q.result || null; }),
    // [{ chave, valor }]: a chave da loja e o registro { chave, quando, em }
    lerMostrados: () => transacao(['mostrados'], 'readonly', (tx) => {
      const s = tx.objectStore('mostrados');
      const ks = s.getAllKeys(), vs = s.getAll();
      return () => (ks.result || []).map((chave, i) => ({ chave, valor: (vs.result || [])[i] }));
    }),
    marcar: (novos, velhas) => transacao(['mostrados'], 'readwrite', (tx) => {
      const s = tx.objectStore('mostrados');
      for (const k of velhas) s.delete(k);
      for (const m of novos) s.put(m, m.chave);
    }),
    // o último recibo, na loja cfg com a chave 'recebido' (o app lê cfg/'atual'; a versão do banco não muda)
    gravarRecibo: (recibo) => transacao(['cfg'], 'readwrite', (tx) => { tx.objectStore('cfg').put(recibo, 'recebido'); }),
    // o histórico (cfg/'historico') e a última renovação com o app fechado (cfg/'reposto')
    anotarChegada: (nova, agora) => transacao(['cfg'], 'readwrite', (tx) => {
      const s = tx.objectStore('cfg'), q = s.get('historico');
      q.onsuccess = () => { s.put(AvisosSW.juntarChegada(q.result, nova, agora), 'historico'); };
    }),
    gravarReposto: (r) => transacao(['cfg'], 'readwrite', (tx) => { tx.objectStore('cfg').put(r, 'reposto'); }),
  });
})();
// O banco com o espelho da vez: o daqui ou, com a agenda dividida, o que o outro aparelho deixou no servidor, se for mais novo.
const bancoDaVez = () => Object.assign({}, BancoSW, {
  lerEspelho: () => AvisosSW.espelhoDaVez({ banco: BancoSW, pedir: (url, init) => fetch(url, init), subtle: self.crypto && self.crypto.subtle }),
});

// Os pushes um de cada vez: dois que chegam juntos (um repetido) não leem `mostrados` antes de o outro marcar. O recibo
// vai depois de mostrar e fora da fila (o seguinte não espera a rede); o waitUntil cobre os dois e devolve o que
// tratarPush fez.
let filaPush = Promise.resolve();
function mostrarOsDevidos(local) {
  const vez = filaPush.then(async () => {
    const res = await AvisosSW.tratarPush({ banco: bancoDaVez(), registro: self.registration, agora: Date.now(), local });
    const chegada = AvisosSW.chegadaDe(res, Date.now(), local);
    if (!local || chegada.itens.length) { try { await BancoSW.anotarChegada(chegada, Date.now()); } catch (e) { /* o histórico nunca derruba o aviso */ } }
    return res;
  });
  filaPush = vez.catch(() => {});
  return vez;
}
self.addEventListener('push', e => {
  e.waitUntil(mostrarOsDevidos(false).then(async (res) => {
    try {
      await AvisosSW.confirmarRecebimento({
        recibo: AvisosSW.reciboDe(res, Date.now()), banco: BancoSW, clients: self.clients, escopo: self.registration.scope,
        pedir: typeof fetch === 'function' ? (url, init) => fetch(url, init) : null,
      });
    } catch (err) { /* o recibo nunca derruba o push */ }
    return res;
  }));
});

// A versão deste service worker, para o diagnóstico dos avisos no app ({ pergunta: 'versao' } → { versao }), pela porta
// do MessageChannel (ou de volta a quem perguntou).
self.addEventListener('message', e => {
  const d = e && e.data;
  if (d && typeof d === 'object' && d.pedido === 'mostrar') { if (typeof e.waitUntil === 'function') e.waitUntil(mostrarOsDevidos(true)); return; }
  if (!d || typeof d !== 'object' || d.pergunta !== 'versao') return;
  const resposta = { versao: CACHE };
  try {
    if (e.ports && e.ports[0]) e.ports[0].postMessage(resposta);
    else if (e.source && typeof e.source.postMessage === 'function') e.source.postMessage(resposta);
  } catch (err) { /* quem perguntou já foi */ }
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(AvisosSW.tratarClique({ notificacao: e.notification, acao: e.action, clients: self.clients, escopo: self.registration.scope }));
});

self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil(AvisosSW.tratarTrocaDeAssinatura({
    banco: bancoDaVez(), pushManager: self.registration.pushManager, pedir: (url, init) => fetch(url, init), evento: e,
    relogio: () => Date.now(), dormir: (ms) => new Promise(r => setTimeout(r, ms)),
  }));
});

// O app fechou antes de mandar os horários (sem internet): o navegador chama quando ela volta, e de novo se falhar. E, no app
// instalado, chama de tempos em tempos: a inscrição que morreu volta sem ninguém abrir a agenda.
const TAREFA_AVISOS = 'agenda-avisos';
const reporAgora = () => AvisosSW.reporHorarios({
  banco: bancoDaVez(), pushManager: self.registration.pushManager, permissao: typeof Notification === 'undefined' ? 'default' : Notification.permission,
  pedir: (url, init) => fetch(url, init), relogio: () => Date.now(),
});
self.addEventListener('sync', e => {
  if (e.tag !== TAREFA_AVISOS) return;
  e.waitUntil(reporAgora().then((r) => { if (r.status === 0) throw new Error('sem resposta: o navegador tenta de novo'); return r; }));
});
self.addEventListener('periodicsync', e => { if (e.tag === TAREFA_AVISOS) e.waitUntil(reporAgora()); });
