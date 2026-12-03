// Cadastro de profissional: envia para o Google Apps Script (planilha privada, status "Pendente").
// Só aparece no site depois que o responsável aprovar.
const CONFIG = window.ATS || {};
const form = document.getElementById("cadastro");
const status = document.getElementById("status");
const VERSAO_ACEITE = "2026-12-02b"; // inclui Instagram e bairros na autorização

function avisar(texto) { status.textContent = texto; }

// Bairros: procurar na lista e "toda Salvador" desliga a lista.
const listaBairros = document.getElementById("lista-bairros");
const semAcento = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
document.getElementById("filtro-bairro").addEventListener("input", (e) => {
  const termo = semAcento(e.target.value.trim());
  for (const l of listaBairros.children) l.hidden = termo && !semAcento(l.textContent).includes(termo);
});
form.toda_salvador.addEventListener("change", (e) => listaBairros.setAttribute("aria-disabled", e.target.checked));

function bairrosEscolhidos() {
  if (form.toda_salvador.checked) return "Toda Salvador";
  const marcados = [...form.querySelectorAll('input[name="bairro"]:checked')].map((i) => i.value);
  const outros = String(form.outros_bairros.value || "").split(",").map((b) => b.trim()).filter(Boolean);
  return [...marcados, ...outros].join(", ");
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(form));
  if (d.empresa) return; // armadilha para robôs

  const digitos = String(d.whatsapp || "").replace(/\D/g, "").replace(/^55(?=\d{11}$)/, "");
  if (!d.nome?.trim() || !d.categoria?.trim() || !d.funcao?.trim()) return avisar("Preencha nome, categoria e serviço.");
  if (!(digitos.length === 11 && digitos[2] === "9")) return avisar("Informe um celular com DDD, ex.: (71) 99999-9999.");
  const bairros = bairrosEscolhidos();
  if (!bairros) return avisar("Marque os bairros que você atende, ou \"Atendo toda Salvador\".");
  if (!form.aceite.checked) return avisar("Para enviar, marque a autorização de publicação.");

  const cadastro = {
    acao: "cadastro", nome: d.nome, whatsapp: digitos, categoria: d.categoria, funcao: d.funcao,
    bairros, descricao: d.descricao, instagram: d.instagram, referencias: d.referencias,
    aceite: `Autorização de publicação, versão ${VERSAO_ACEITE}`,
  };

  if (!CONFIG.SCRIPT_URL) {
    // Cadastro online ainda não ativado: manda por e-mail com os dados preenchidos.
    const corpo = Object.entries(cadastro).filter(([k]) => k !== "acao").map(([k, v]) => `${k}: ${v || "-"}`).join("\n");
    location.href = `mailto:${CONFIG.EMAIL}?subject=${encodeURIComponent("Cadastro de profissional: " + d.nome)}&body=${encodeURIComponent(corpo)}`;
    return avisar("Abrimos seu e-mail com os dados preenchidos. É só enviar.");
  }

  const botao = form.querySelector("button[type=submit]");
  botao.disabled = true;
  avisar("Enviando…");
  try {
    await fetch(CONFIG.SCRIPT_URL, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(cadastro) });
    form.reset();
    avisar("Cadastro recebido! Vamos conferir seus dados e avisar pelo WhatsApp quando você aparecer no site.");
  } catch (erro) {
    avisar("Não foi possível enviar agora. Confira sua conexão e tente de novo.");
  } finally {
    botao.disabled = false;
  }
});
