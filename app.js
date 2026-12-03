// Base de dados: planilha Google (precisa estar como "qualquer pessoa com o link pode ler").
const PLANILHA_ID = "1AX96gAjMSfEV1EvBvMt38_6pv-PEqmiUCEk4KDe_WBY";
const ABA = "Contatos";

// Contador de cliques e contatos oficiais vêm de config.js.
// O contador registra só: data/hora, tipo (whatsapp/ligar), profissional, função e categoria. Nada do visitante.
const CONFIG = window.ATS || {};
const CONTADOR_URL = CONFIG.SCRIPT_URL || "";

const $ = (id) => document.getElementById(id);
const busca = $("busca"), categoria = $("categoria"), especialidade = $("especialidade"), bairro = $("bairro");
const TODA_SALVADOR = "Toda Salvador";
let dados = [];
const POR_PAGINA = 12; // a página não fica infinita no celular
let limite = POR_PAGINA;

const normalizar = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const unicos = (lista) => [...new Set(lista)].filter(Boolean).sort((a, b) => a.localeCompare(b, "pt-BR"));

function el(tag, texto, classe) {
  const no = document.createElement(tag);
  if (texto) no.textContent = texto;
  if (classe) no.className = classe;
  return no;
}

// Classifica o número para só oferecer links que fazem sentido.
function contato(telefone) {
  const d = telefone.replace(/\D/g, "");
  if (d.length === 11 && d[2] === "9") return { tel: "+55" + d, zap: "55" + d };
  if (d.length === 10 && /[2-5]/.test(d[2])) return { tel: "+55" + d };
  return {};
}

// A consulta usa JSONP, o formato que o Google aceita a partir de qualquer site.
function carregar() {
  $("status").textContent = "Carregando a lista de profissionais…";
  $("lista").replaceChildren();
  const script = document.createElement("script");
  const limite = setTimeout(falhou, 15000);
  window.atsDados = (resposta) => {
    clearTimeout(limite);
    script.remove();
    try {
      if (resposta.status === "error") throw new Error("consulta recusada");
      dados = converter(resposta.table);
      if (!dados.length) throw new Error("planilha vazia");
    } catch (e) { return falhou(); }
    iniciar();
  };
  script.onerror = () => { clearTimeout(limite); falhou(); };
  script.src = `https://docs.google.com/spreadsheets/d/${PLANILHA_ID}/gviz/tq?tqx=responseHandler:atsDados&headers=1&sheet=${encodeURIComponent(ABA)}&_=${Date.now()}`;
  document.body.appendChild(script);
}

function converter(tabela) {
  const colunas = tabela.cols.map((c) => normalizar(c.label || ""));
  // "Bairros" é opcional: lista separada por vírgula, ou "Toda Salvador".
  const posicao = ["categoria", "funcao", "nome", "telefone", "observacao", "bairros", "instagram", "destaque"].map((n) => colunas.indexOf(n));
  if (posicao.slice(0, 4).includes(-1)) throw new Error("colunas não encontradas");
  return tabela.rows.map((linha) => {
    const [cat, funcao, nome, telefone, obs, bairrosTexto, instagramTexto, destaqueTexto] = posicao.map((i) => {
      const celula = i < 0 ? null : linha.c[i];
      return celula ? String(celula.f ?? celula.v ?? "").trim() : "";
    });
    const bairros = bairrosTexto.split(",").map((b) => b.trim()).filter(Boolean);
    const todaCidade = bairros.some((b) => normalizar(b) === normalizar(TODA_SALVADOR));
    return { cat, funcao, nome, telefone, obs, bairros: todaCidade ? [] : bairros, todaCidade, instagram: perfilInstagram(instagramTexto),
      destaque: ["sim", "s", "x", "1", "destaque"].includes(normalizar(destaqueTexto)),
      indice: normalizar([cat, funcao, nome, obs, bairrosTexto].join(" ")) };
  }).filter((p) => p.nome)
    // Destaques primeiro; o resto mantém a ordem da planilha.
    .map((p, i) => ({ p, i })).sort((a, b) => (b.p.destaque - a.p.destaque) || (a.i - b.i)).map((x) => x.p);
}

// Aceita "@perfil", "perfil" ou o link completo; devolve só o nome do perfil.
function perfilInstagram(texto) {
  const m = String(texto || "").trim().match(/^(?:https?:\/\/)?(?:www\.)?(?:instagram\.com\/)?@?([A-Za-z0-9._]{1,30})\/?$/);
  return m ? m[1] : "";
}

function falhou() {
  const caixa = el("div", "", "erro");
  const botao = el("button", "Tentar de novo");
  botao.type = "button";
  botao.onclick = carregar;
  caixa.append(el("p", "Confira sua conexão e tente de novo."), botao);
  $("status").textContent = "Não foi possível carregar a lista.";
  $("lista").replaceChildren(caixa);
}

function opcoes(select, rotulo, valores, atual) {
  select.replaceChildren(new Option(rotulo, ""), ...valores.map((v) => new Option(v, v)));
  select.value = valores.includes(atual) ? atual : "";
}

function atualizarEspecialidades(atual) {
  const base = dados.filter((p) => !categoria.value || p.cat === categoria.value);
  opcoes(especialidade, "Todas as especialidades", unicos(base.map((p) => p.funcao)), atual);
}

function iniciar() {
  const url = new URLSearchParams(location.search);
  const categorias = unicos(dados.map((p) => p.cat));
  opcoes(categoria, "Todas as categorias", categorias, url.get("categoria"));
  atualizarEspecialidades(url.get("especialidade"));
  if (bairro) opcoes(bairro, "Todos os bairros", unicos(dados.flatMap((p) => p.bairros)), url.get("bairro"));
  $("atalhos").replaceChildren(...["", ...categorias].map((c) => {
    const b = el("button", c || "Todas");
    b.type = "button";
    b.dataset.categoria = c;
    b.onclick = () => { categoria.value = c; atualizarEspecialidades(""); limite = POR_PAGINA; mostrar(); };
    return b;
  }));
  mostrar();
}

function registrarClique(tipo, p) {
  if (!CONTADOR_URL || !navigator.sendBeacon) return;
  try {
    navigator.sendBeacon(CONTADOR_URL, JSON.stringify({ tipo, nome: p.nome, funcao: p.funcao, categoria: p.cat }));
  } catch (e) { /* o contato abre normalmente mesmo se o registro falhar */ }
}

// "Reportar problema": abre WhatsApp oficial (ou e-mail) já citando o profissional.
function linkReportar(p) {
  const texto = `Quero reportar um problema com o contato de ${p.nome} (${p.funcao}) no Aqui Tem Salvador: `;
  let href = "";
  if (CONFIG.WHATSAPP) href = `https://wa.me/${CONFIG.WHATSAPP}?text=${encodeURIComponent(texto)}`;
  else if (CONFIG.EMAIL) href = `mailto:${CONFIG.EMAIL}?subject=${encodeURIComponent("Reportar problema: " + p.nome)}&body=${encodeURIComponent(texto)}`;
  if (!href) return null;
  const a = el("a", "Reportar problema", "reportar");
  a.href = href;
  if (CONFIG.WHATSAPP) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
  a.setAttribute("aria-label", `Reportar problema com o contato de ${p.nome}`);
  return a;
}

// Ícones simples (genéricos, não são os logotipos oficiais).
const ICONES = {
  fone: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/></svg>',
  zap: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M4 5h16v11H9l-5 4z"/></svg>',
  insta: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="3" y="6" width="18" height="14" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 6l1.5-2h5L16 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
};
function comIcone(a, icone) {
  a.insertAdjacentHTML("afterbegin", ICONES[icone]);
  return a;
}

function cartao(p) {
  const item = el("li", "", "pessoa");
  if (p.destaque) item.append(el("span", "Destaque", "selo"));
  item.append(el("h3", p.nome));
  if (p.obs) item.append(el("p", p.obs, "obs"));
  if (p.todaCidade || p.bairros.length) item.append(el("p", `Atende: ${p.todaCidade ? TODA_SALVADOR : p.bairros.join(", ")}`, "obs"));
  item.append(el("p", p.telefone || "Sem telefone", "fone"));

  const c = contato(p.telefone);
  if (!c.tel) {
    if (p.telefone) item.append(el("p", "Número incompleto: confirme antes de ligar.", "aviso"));
    return item;
  }
  const acoes = el("div", "", "acoes");
  const link = (texto, href, classe) => {
    const a = el("a", texto, classe);
    a.href = href;
    a.setAttribute("aria-label", `${texto}: ${p.nome}, ${p.funcao}`);
    acoes.append(a);
    return a;
  };
  if (c.zap) {
    // A mensagem pronta mostra ao profissional que o cliente veio do Aqui Tem Salvador.
    const servico = p.funcao ? ` Preciso de um serviço de ${p.funcao.toLowerCase()}.` : "";
    const msg = encodeURIComponent(`Olá, ${p.nome}! Vi seu contato no *Aqui Tem Salvador* (aquitemsalvador.com.br).${servico}`);
    const a = comIcone(link("WhatsApp", `https://wa.me/${c.zap}?text=${msg}`, "zap"), "zap");
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.addEventListener("click", () => registrarClique("whatsapp", p));
  }
  comIcone(link("Ligar", `tel:${c.tel}`, "ligar"), "fone").addEventListener("click", () => registrarClique("ligar", p));
  if (p.instagram) {
    const insta = comIcone(link("Instagram", `https://instagram.com/${p.instagram}`, "insta"), "insta");
    insta.target = "_blank";
    insta.rel = "noopener noreferrer";
    insta.addEventListener("click", () => registrarClique("instagram", p));
  }
  item.append(acoes);
  const reportar = linkReportar(p);
  if (reportar) item.append(reportar);
  return item;
}

function mostrar() {
  if (!dados.length) return;
  const termos = normalizar(busca.value).split(/\s+/).filter(Boolean);
  const filtrados = dados.filter((p) =>
    (!categoria.value || p.cat === categoria.value) &&
    (!especialidade.value || p.funcao === especialidade.value) &&
    (!bairro || !bairro.value || p.todaCidade || p.bairros.includes(bairro.value)) &&
    termos.every((t) => p.indice.includes(t)));

  const visiveis = filtrados.slice(0, limite);
  const grupos = new Map();
  for (const p of visiveis) {
    const chave = JSON.stringify([p.cat, p.funcao]);
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(p);
  }
  $("lista").replaceChildren(...[...grupos.values()].map((pessoas) => {
    const secao = el("section", "", "grupo");
    const titulo = el("h2", pessoas[0].funcao);
    titulo.append(el("small", pessoas[0].cat));
    const grade = el("ul", "", "grade");
    grade.append(...pessoas.map(cartao));
    secao.append(titulo, grade);
    return secao;
  }));

  const n = filtrados.length;
  if (n > visiveis.length) {
    const mais = el("button", `Mostrar mais (${n - visiveis.length} restantes)`, "mais");
    mais.type = "button";
    mais.onclick = () => { limite += POR_PAGINA; mostrar(); };
    $("lista").append(mais);
  }
  $("status").textContent = n
    ? `${n} ${n === 1 ? "contato encontrado" : "contatos encontrados"}${n > visiveis.length ? `, mostrando ${visiveis.length}` : ""}`
    : "Nenhum contato encontrado. Tente outro termo ou limpe os filtros.";
  for (const b of $("atalhos").children) b.setAttribute("aria-pressed", b.dataset.categoria === categoria.value);

  const url = new URLSearchParams();
  if (categoria.value) url.set("categoria", categoria.value);
  if (especialidade.value) url.set("especialidade", especialidade.value);
  if (bairro && bairro.value) url.set("bairro", bairro.value);
  history.replaceState(null, "", url.size ? `?${url}` : location.pathname);
}

const filtrar = () => { limite = POR_PAGINA; mostrar(); };
busca.addEventListener("input", filtrar);
especialidade.addEventListener("change", filtrar);
if (bairro) bairro.addEventListener("change", filtrar);
categoria.addEventListener("change", () => { atualizarEspecialidades(""); filtrar(); });
$("filtros").addEventListener("submit", (e) => e.preventDefault());
$("limpar").addEventListener("click", () => { busca.value = ""; categoria.value = ""; if (bairro) bairro.value = ""; atualizarEspecialidades(""); filtrar(); });
carregar();
