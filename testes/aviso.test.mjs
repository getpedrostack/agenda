import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// v26 (22/12/2026): o aviso do pé da tela ("Apagado. Desfazer") dá tempo de ler e decidir. O trecho da página roda aqui com um
// relógio de mentira e um $toast mínimo, que faz como o navegador: tirar da página o botão que tem o foco dispara o focusout.
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const trecho = html.slice(html.indexOf('let toastAtual = null;'), html.indexOf('// Um aviso que não nasce de um gesto aqui'));

function montar() {
  let agora = 0, prox = 1;
  const prazos = new Map(), ouvintes = {}, $toast = {
    filhos: [], foco: null, visivel: false,
    classList: { add: () => { $toast.visivel = true; }, remove: () => { $toast.visivel = false; } },
    addEventListener: (ev, f) => (ouvintes[ev] ||= []).push(f),
    disparar: (ev) => (ouvintes[ev] || []).forEach((f) => f()),
    append: (...n) => $toast.filhos.push(...n),
    replaceChildren: (...n) => { const saiu = $toast.foco && todos().includes($toast.foco); $toast.filhos = n; if (saiu) { $toast.foco = null; $toast.disparar('focusout'); } },
  };
  const todos = () => $toast.filhos.flatMap((n) => [n, ...n.filhos]); // v32: os botões ficam juntos, dentro de um .botoes
  const el = (tag, classe, texto) => ({ tag, classe, texto, filhos: [], append(...n) { this.filhos.push(...n); }, addEventListener(ev, f) { this[ev] = f; } });
  const api = new Function('$toast', 'el', 'setTimeout', 'clearTimeout', 'posicionarToast', 'mostrarAvisoNaFila', 'mostrarAvisoGuardado', 'ultimoPasso', 'desfazerComo', 'comMouse',
    trecho + '\nreturn { toast, fecharToast };')($toast, el,
    (f, ms) => { prazos.set(prox, { f, em: agora + ms }); return prox++; }, (id) => prazos.delete(id), () => {}, () => {}, () => {}, () => {}, (passo, desfazer) => desfazer(), true); // v32: o Ctrl+Z e o botão desfazem o mesmo passo
  const passar = (ms) => {
    for (const ate = agora + ms; ;) {
      const [id, p] = [...prazos].filter(([, x]) => x.em <= ate).sort((a, b) => a[1].em - b[1].em)[0] || [];
      if (!id) { agora = ate; return; }
      prazos.delete(id); agora = p.em; p.f();
    }
  };
  return { ...api, $toast, passar, botao: () => todos().find((n) => n.tag === 'button'), texto: () => $toast.filhos[0].texto };
}

test('com uma ação, o aviso fica pelo menos 8 s; sem ação, o prazo pedido', () => {
  const a = montar();
  a.toast('Apagado', { rotulo: 'Desfazer', acao() {}, ms: 4000 });
  a.passar(7900); assert.equal(a.$toast.visivel, true);
  a.passar(200); assert.equal(a.$toast.visivel, false);
  a.toast('Salvo', { ms: 4000 });
  a.passar(3900); assert.equal(a.$toast.visivel, true);
  a.passar(200); assert.equal(a.$toast.visivel, false);
});

test('com o mouse ou o foco nele, o aviso espera; saiu, o prazo recomeça', () => {
  for (const [entra, sai] of [['pointerenter', 'pointerleave'], ['focusin', 'focusout']]) {
    const a = montar();
    a.toast('Apagado', { rotulo: 'Desfazer', acao() {} });
    a.passar(7000); a.$toast.disparar(entra);
    a.passar(60000); assert.equal(a.$toast.visivel, true, entra);
    a.$toast.disparar(sai);
    a.passar(7900); assert.equal(a.$toast.visivel, true, sai);
    a.passar(200); assert.equal(a.$toast.visivel, false, sai);
  }
});

test('um aviso novo no lugar do que tinha o foco no "Desfazer" conta o próprio prazo, sem erro', () => {
  const a = montar();
  a.toast('Apagado', { rotulo: 'Desfazer', acao() {} });
  a.$toast.foco = a.botao(); a.$toast.disparar('focusin');
  a.toast('Movido', { rotulo: 'Desfazer', acao() {} }); // o botão com o foco sai da página aqui
  assert.equal(a.texto(), 'Movido');
  a.passar(7900); assert.equal(a.$toast.visivel, true);
  a.passar(200); assert.equal(a.$toast.visivel, false);
});

test('o aviso sem prazo não some com o tempo, nem depois de o mouse passar por ele', () => {
  const a = montar();
  a.toast('Compromisso não salvo', { rotulo: 'Recuperar', acao() {}, semPrazo: true });
  a.$toast.disparar('pointerenter'); a.$toast.disparar('pointerleave');
  a.passar(3600000); assert.equal(a.$toast.visivel, true);
  a.fecharToast(); assert.equal(a.$toast.visivel, false);
});
