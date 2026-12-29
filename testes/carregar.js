/* Carrega os scripts do Toba fora do navegador, com um localStorage de mentira que tem
 * tamanho máximo (pra testar memória cheia). Sem npm: só Node 22+. Dados sempre fictícios. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const RAIZ = process.env.TOBA_RAIZ || path.join(__dirname, "..");

function memoria(limite = Infinity) {
  const dados = new Map();
  return {
    limite,
    dados,
    getItem: (k) => (dados.has(k) ? dados.get(k) : null),
    removeItem: (k) => { dados.delete(k); },
    setItem(k, v) {
      const texto = String(v);
      let usado = texto.length;
      dados.forEach((valor, chave) => { if (chave !== k) usado += valor.length; });
      if (usado > this.limite) throw new Error("QuotaExceededError");
      dados.set(k, texto);
    },
  };
}

function elemento() {
  const nada = () => {};
  return {
    addEventListener: nada, appendChild: nada, setAttribute: nada, remove: nada, insertAdjacentHTML: nada, style: {}, dataset: {},
    classList: { add: nada, remove: nada, toggle: nada, contains: () => false },
    querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ top: 0, bottom: 0, left: 0, width: 0, height: 0 }),
  };
}

// carregar(["assets/toba-common.js", ...]) -> { ctx, memoria, avisos, rodar("expressão", { variáveis }) }
function carregar(arquivos, { native } = {}) {
  const mem = memoria();
  const avisos = [];
  const documento = { ...elemento(), getElementById: elemento, readyState: "loading", hidden: false, visibilityState: "visible", body: elemento(), documentElement: elemento(), head: elemento(), createElement: elemento, currentScript: null };
  const ctx = {
    console: { log() {}, warn() {}, error() {} },
    localStorage: mem, document: documento, navigator: { userAgent: "" }, location: { search: "", pathname: "/", href: "http://localhost/" },
    history: { state: null, pushState() {}, replaceState() {}, back() {} }, addEventListener() {}, scrollTo() {}, matchMedia: () => ({ matches: false, addEventListener() {} }),
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, URL, URLSearchParams,
  };
  if (native) ctx.TobaNative = native;
  ctx.window = ctx;
  vm.createContext(ctx);
  arquivos.forEach((a) => vm.runInContext(fs.readFileSync(path.join(RAIZ, a), "utf8"), ctx, { filename: a }));
  // o que a tela mostraria vira lista
  ctx.showPageMessage = (texto, opcoes) => { avisos.push({ texto, ...opcoes }); };
  ctx.tobaToast = () => {};
  return {
    ctx, memoria: mem, avisos,
    rodar(expressao, variaveis = {}) {
      Object.assign(ctx, variaveis);
      return vm.runInContext(expressao, ctx);
    },
    ler: (chave) => JSON.parse(mem.getItem(chave)),
  };
}

module.exports = { carregar };
