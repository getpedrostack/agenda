// O cofre: onde a mesma agenda se encontra quando está em mais de um aparelho.
//
// É um Durable Object com SQLite. Um por agenda (o nome é o do cofre, sorteado no aparelho) e um, que dura
// minutos, por código de ligação (a "caixa"). Tudo chega trancado: os nomes dos registros são resumos com chave
// e os corpos vão cifrados com uma chave que só os aparelhos têm. Aqui não há o que ler: só versões, tamanhos e horas.
//
// Tabelas do cofre:
//   cofre     uma linha: { acesso (SHA-256 do segredo de acesso), seq (a última versão usada), criadoEm }
//   itens     { nome, v, corpo }: v cresce a cada gravação, no cofre inteiro; "o que mudou desde v" é uma leitura
//   espelhos  { dispositivo, corpo, em }: o que cada celular deve avisar, trancado, escrito por outro aparelho
// Tabela da caixa: { corpo, ate }.
//
// Gravar é comparar e trocar: a mudança só entra se quem a manda conhecia a versão atual do registro. Quem perde a
// corrida recebe a versão que ganhou, junta as duas no aparelho e manda de novo. Nada é sobrescrito às cegas.
//
// Quem chama é só o worker.js, que confere origem, formato e tamanho. Sem import de 'cloudflare:workers', para os
// testes rodarem a classe em Node com o SQLite dele.

const MAX_MUDANCAS = 400; // por pedido
const MAX_CORPO = 300 * 1024; // caracteres de um registro trancado
const PAGINA_ITENS = 500;
const PAGINA_CORPO = 500 * 1024; // caracteres numa resposta (passa disso só com um registro sozinho)
const MAX_BANCO = 200 * 1024 * 1024; // bytes: uma agenda não chega perto; protege a cota do dono
const MAX_ESPELHOS = 20;

const RE_NOME = /^[A-Za-z0-9_-]{22}$/;
const RE_CORPO = /^[A-Za-z0-9_-]+$/;

const falha = (status, erro) => Object.assign(new Error(erro), { status, erro });

export class Cofre {
  constructor(ctx) {
    this.ctx = ctx;
    this.sql = ctx.storage.sql;
  }

  async fetch(pedido) {
    const op = new URL(pedido.url).pathname.slice(1);
    try {
      const operacao = OPERACOES[op];
      if (!operacao) throw falha(404, 'rota');
      const resposta = await operacao.call(this, await pedido.json());
      return Response.json({ ok: true, ...resposta });
    } catch (erro) {
      if (!erro.status) throw erro;
      return Response.json({ ok: false, erro: erro.erro }, { status: erro.status });
    }
  }

  // A caixa do código venceu sem ninguém buscar.
  async alarm() {
    if (this.uma('SELECT ate FROM caixa')) await this.ctx.storage.deleteAll();
  }

  // A primeira linha, ou null; null também se a tabela ainda não existe (um nome qualquer não cria nada).
  uma(consulta, ...valores) {
    try {
      return this.sql.exec(consulta, ...valores).toArray()[0] ?? null;
    } catch (erro) {
      if (/no such table/i.test(String(erro?.message))) return null;
      throw erro;
    }
  }

  abrir(acesso) {
    const cofre = this.uma('SELECT acesso, seq FROM cofre');
    if (!cofre) throw falha(404, 'sem_cofre');
    if (!igualTempoConstante(cofre.acesso, acesso)) throw falha(403, 'acesso');
    return cofre;
  }
}

const OPERACOES = {
  // Criar de novo o mesmo cofre (a resposta se perdeu no caminho) não estraga nada.
  criar({ acesso, agora }) {
    const existe = this.uma('SELECT acesso FROM cofre');
    if (existe) {
      if (!igualTempoConstante(existe.acesso, acesso)) throw falha(403, 'acesso');
      return {};
    }
    this.ctx.storage.transactionSync(() => {
      this.sql.exec('CREATE TABLE cofre (acesso TEXT NOT NULL, seq INTEGER NOT NULL, criadoEm INTEGER NOT NULL)');
      this.sql.exec('CREATE TABLE itens (nome TEXT PRIMARY KEY, v INTEGER NOT NULL, corpo TEXT NOT NULL)');
      this.sql.exec('CREATE UNIQUE INDEX itens_v ON itens (v)');
      this.sql.exec('CREATE TABLE espelhos (dispositivo TEXT PRIMARY KEY, corpo TEXT NOT NULL, em INTEGER NOT NULL)');
      this.sql.exec('INSERT INTO cofre (acesso, seq, criadoEm) VALUES (?, 0, ?)', acesso, agora);
    });
    return {};
  },

  conferir({ acesso }) {
    this.abrir(acesso);
    return {};
  },

  // { desde, mudancas: [{ n, v, c }] } → { seq, mais, aceitas: [[n, v]], mudancas: [{ n, v, c }] }.
  // mudancas da resposta: tudo o que mudou depois de `desde`, fora o que este pedido acabou de gravar. Com `mais`, a
  // página acabou antes: o próximo pedido vai com `desde` = seq.
  sinc({ acesso, desde, mudancas }) {
    const cofre = this.abrir(acesso);
    if (!Number.isSafeInteger(desde) || desde < 0) throw falha(400, 'invalido');
    if (!Array.isArray(mudancas) || mudancas.length > MAX_MUDANCAS || !mudancas.every(mudancaValida)) throw falha(400, 'invalido');
    if (mudancas.length && this.sql.databaseSize > MAX_BANCO) throw falha(507, 'cheio');

    let seq = cofre.seq;
    const aceitas = [];
    if (mudancas.length) {
      this.ctx.storage.transactionSync(() => {
        for (const { n, v, c } of mudancas) {
          const atual = this.uma('SELECT v FROM itens WHERE nome = ?', n);
          if ((atual ? atual.v : 0) !== v) continue; // mudou no outro aparelho: a versão de lá vai na resposta
          seq += 1;
          this.sql.exec(
            'INSERT INTO itens (nome, v, corpo) VALUES (?, ?, ?) ON CONFLICT (nome) DO UPDATE SET v = excluded.v, corpo = excluded.corpo',
            n, seq, c,
          );
          aceitas.push([n, seq]);
        }
        if (aceitas.length) this.sql.exec('UPDATE cofre SET seq = ?', seq);
      });
    }

    const minhas = new Set(aceitas.map(([n]) => n));
    const saida = [];
    let tamanho = 0;
    let ate = seq;
    let mais = false;
    for (const { nome, v, corpo } of this.sql.exec('SELECT nome, v, corpo FROM itens WHERE v > ? ORDER BY v', desde)) {
      if (saida.length && (saida.length >= PAGINA_ITENS || tamanho + corpo.length > PAGINA_CORPO)) {
        mais = true;
        break;
      }
      if (minhas.has(nome)) continue;
      saida.push({ n: nome, v, c: corpo });
      tamanho += corpo.length;
      ate = v;
    }
    return { seq: mais ? ate : seq, mais, aceitas, mudancas: saida };
  },

  porEspelho({ acesso, dispositivo, corpo, agora }) {
    this.abrir(acesso);
    if (!corpoValido(corpo)) throw falha(400, 'invalido');
    this.sql.exec(
      'INSERT INTO espelhos (dispositivo, corpo, em) VALUES (?, ?, ?) ON CONFLICT (dispositivo) DO UPDATE SET corpo = excluded.corpo, em = excluded.em',
      dispositivo, corpo, agora,
    );
    // os de aparelhos que saíram não se acumulam: ficam os 20 mais novos
    this.sql.exec('DELETE FROM espelhos WHERE dispositivo NOT IN (SELECT dispositivo FROM espelhos ORDER BY em DESC LIMIT ?)', MAX_ESPELHOS);
    return {};
  },

  lerEspelho({ acesso, dispositivo }) {
    this.abrir(acesso);
    const espelho = this.uma('SELECT corpo FROM espelhos WHERE dispositivo = ?', dispositivo);
    return { corpo: espelho ? espelho.corpo : null };
  },

  async apagar({ acesso }) {
    this.abrir(acesso);
    await this.ctx.storage.deleteAll();
    return {};
  },

  // A caixa: o segredo do cofre, trancado com o código que a pessoa digita. Sai de lá uma vez só.
  async porCaixa({ corpo, ate, agora }) {
    if (!corpoValido(corpo) || !Number.isSafeInteger(ate) || ate <= agora) throw falha(400, 'invalido');
    const ja = this.uma('SELECT ate FROM caixa');
    if (ja && ja.ate > agora) throw falha(409, 'ocupado');
    this.ctx.storage.transactionSync(() => {
      this.sql.exec('CREATE TABLE IF NOT EXISTS caixa (corpo TEXT NOT NULL, ate INTEGER NOT NULL)');
      this.sql.exec('DELETE FROM caixa');
      this.sql.exec('INSERT INTO caixa (corpo, ate) VALUES (?, ?)', corpo, ate);
    });
    await this.ctx.storage.setAlarm(ate);
    return {};
  },

  async pegarCaixa({ agora }) {
    const caixa = this.uma('SELECT corpo, ate FROM caixa');
    if (!caixa) throw falha(404, 'codigo');
    await this.ctx.storage.deleteAll();
    if (caixa.ate <= agora) throw falha(404, 'codigo');
    return { corpo: caixa.corpo };
  },
};

const corpoValido = (c) => typeof c === 'string' && c.length <= MAX_CORPO && RE_CORPO.test(c);
const mudancaValida = (m) =>
  m !== null && typeof m === 'object' && typeof m.n === 'string' && RE_NOME.test(m.n) && Number.isSafeInteger(m.v) && m.v >= 0 && corpoValido(m.c);

function igualTempoConstante(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferenca === 0;
}
