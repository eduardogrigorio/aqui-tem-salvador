// Configuração do site — único lugar para trocar contatos e o endereço do script.
window.ATS = {
  // URL do app da Web do Google Apps Script (termina em /exec). Vazio = contador e cadastro online desligados.
  SCRIPT_URL: "",
  // Canal oficial de contato.
  EMAIL: "contato@aquitemsalvador.com.br",
  // WhatsApp oficial só com números, com DDI e DDD (ex.: 5571999999999). Vazio = não mostra.
  WHATSAPP: "5571988003296",
};

// Mostra o WhatsApp oficial no rodapé quando o número estiver preenchido.
document.addEventListener("DOMContentLoaded", () => {
  if (!window.ATS.WHATSAPP) return;
  for (const a of document.querySelectorAll("[data-whatsapp-oficial]")) {
    a.href = `https://wa.me/${window.ATS.WHATSAPP}`;
    a.hidden = false;
  }
});
