// Um telefone de mentira, com o jeito do Chrome do Android: um microfone por vez, um bipe a cada abertura, o reconhecimento
// que fecha sozinho depois do texto final, o eco da própria voz, e os eventos que chegam atrasados. O tempo é o da página
// (o relógio do teste anda com ele).
(() => {
  const T = window.__tel = { bipes: 0, abertos: 0, maxAbertos: 0, falou: [], falando: null, recs: [], log: [], eco: false, erroAoAbrir: null, semFimDaVoz: false, vozPresa: false };
  const anota = (x) => T.log.push(Math.round(performance.now()) + ' ' + x);
  const ev = (r, nome, dados = {}) => { const f = r['on' + nome]; if (f) f.call(r, Object.assign({ type: nome }, dados)); for (const g of r._ouv[nome] || []) g.call(r, Object.assign({ type: nome }, dados)); };
  class Rec {
    constructor() { this._ouv = {}; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; this.vivo = false; T.recs.push(this); }
    addEventListener(n, f) { (this._ouv[n] = this._ouv[n] || []).push(f); }
    removeEventListener(n, f) { this._ouv[n] = (this._ouv[n] || []).filter((x) => x !== f); }
    start() {
      if (this.vivo) throw new DOMException('already started', 'InvalidStateError');
      if (T.abertos > 0) anota('ERRO dois microfones');
      this.vivo = true; this.finais = []; T.abertos++; T.maxAbertos = Math.max(T.maxAbertos, T.abertos); T.bipes++; T.rec = this; anota('abre');
      if (T.erroAoAbrir) { const e = T.erroAoAbrir; setTimeout(() => this._morre(e), 20); return; }
      setTimeout(() => { if (!this.vivo) return; ev(this, 'start'); ev(this, 'audiostart'); }, 40);
      this._mudo = setTimeout(() => this._morre('no-speech'), 7000);
    }
    _morre(erro) { if (!this.vivo) return; this.vivo = false; T.abertos--; clearTimeout(this._mudo); if (erro) ev(this, 'error', { error: erro }); anota('fecha' + (erro ? ' ' + erro : '')); ev(this, 'audioend'); ev(this, 'end'); }
    stop() { if (!this.vivo || this._parando) return; this._parando = true; setTimeout(() => this._morre(null), 60); }
    abort() { if (!this.vivo) return; setTimeout(() => this._morre('aborted'), 30); }
  }
  window.SpeechRecognition = window.webkitSpeechRecognition = Rec;
  const res = (partes) => partes.map(([txt, fim]) => { const alt = (Array.isArray(txt) ? txt : [txt]).map((x) => ({ transcript: x, confidence: fim ? .9 : 0 })); alt.isFinal = !!fim; return alt; });
  T.ouvindo = () => !!(T.rec && T.rec.vivo);
  // o que o reconhecimento devolve: parcial (vai mudando) e final. Falso se o microfone está fechado: ninguém ouve.
  T.parcial = (t) => { const r = T.rec; if (!T.ouvindo()) return false; clearTimeout(r._mudo); ev(r, 'speechstart'); ev(r, 'result', { resultIndex: 0, results: res([...r.finais, [t, false]]) }); return true; };
  T.final = (t, fechar = true) => { const r = T.rec; if (!T.ouvindo()) return false; clearTimeout(r._mudo); r.finais.push([t, true]); ev(r, 'result', { resultIndex: 0, results: res(r.finais) }); if (fechar || !r.continuous) setTimeout(() => r._morre(null), 120); return true; };
  T.repete = (r, t) => ev(r, 'result', { resultIndex: 0, results: res([[t, true]]) }); // um evento velho, de um microfone já fechado
  T.fecha = (erro = null) => { if (T.ouvindo()) T.rec._morre(erro); };
  // a voz: leva o tempo da frase; com o eco ligado, um microfone aberto (ou que abre logo depois) ouve o fim da pergunta
  const dura = (s) => 300 + s.length * 55;
  const voz = { speaking: false, pending: false, paused: false, getVoices: () => [{ lang: 'pt-BR', name: 'pt' }], resume() {}, pause() {}, addEventListener() {},
    speak(u) { T.falou.push(u.text); anota('diz ' + u.text); voz.speaking = true; T.falando = u; u.onstart && u.onstart({}); if (T.vozPresa) return; u._t = setTimeout(() => { if (T.falando !== u) return; voz.speaking = false; T.falando = null; anota('calou'); if (T.eco) setTimeout(() => { if (T.ouvindo()) T.final(T.eco, false); }, 60); if (!T.semFimDaVoz) u.onend && u.onend({}); }, dura(u.text)); },
    cancel() { const u = T.falando; if (!u) return; clearTimeout(u._t); voz.speaking = false; T.falando = null; anota('voz cancelada'); setTimeout(() => { if (T.fimAoCancelar) u.onend && u.onend({}); else u.onerror && u.onerror({ error: 'interrupted' }); }, 0); } };
  Object.defineProperty(window, 'speechSynthesis', { value: voz, configurable: true });
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
})();
