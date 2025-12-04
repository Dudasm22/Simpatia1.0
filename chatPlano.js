const downloadPdfBtn = document.getElementById("download-pdf-btn");
const chatMessages = document.getElementById("chat-messages");
const userInput = document.getElementById("user-input");
const sendBtn = document.getElementById("send-btn");
const planOutput = document.getElementById("plan-output");

// Novo botão de geração de confirmação
const generateBtn = document.getElementById("generate-btn");

// Nova variável para armazenar os dados do formulário
let formData = {};

// Função para exibir uma mensagem no chat
function appendMessage(message, sender) {
    const messageDiv = document.createElement("div");
    messageDiv.classList.add("message", `${sender}-message`);
    // Usar innerHTML para suportar a formatação de confirmação (negrito)
    messageDiv.innerHTML = message; 
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Função para coletar os dados do formulário
function collectFormData() {
    const nivelEnsino = document.getElementById("nivel-ensino").value;
    const formatoAula = document.getElementById("formato-aula").value;
    const nomeCurso = document.getElementById("nome-curso").value;
    const nomeDisciplina = document.getElementById("nome-disciplina").value;
    const horasTotais = document.getElementById("horas-totais").value;
    const semanas = document.getElementById("semanas").value;
    const numReferencias = document.getElementById("num-referencias").value;
    const numReferenciasComp = document.getElementById("num-referencias-comp").value;

    const avaliacaoCheckboxes = document.querySelectorAll('input[name="avaliacao"]:checked');
    const avaliacaoSelecionada = Array.from(avaliacaoCheckboxes).map(cb => cb.value).join(", ");
    const outrosAvaliacao = document.getElementById("outros-avaliacao").value;

    const metodologiaCheckboxes = document.querySelectorAll('input[name="metodologia"]:checked');
    const metodologiasSelecionadas = Array.from(metodologiaCheckboxes).map(cb => cb.value).join(", ");

    const topicosCheckboxes = document.querySelectorAll('input[name="topicos"]:checked');
    const topicosSelecionados = Array.from(topicosCheckboxes).map(cb => cb.value).join(", ");

    formData = {
        // Campos de texto e seleção
        nivelEnsino,
        formatoAula,
        nomeCurso,
        nomeDisciplina,
        horasTotais,
        semanas,
        numReferencias,
        numReferenciasComp,
        // Campos de lista que o Gemini deve alterar/adicionar
        avaliacao: avaliacaoSelecionada + (outrosAvaliacao ? (", " + outrosAvaliacao) : ""),
        metodologias: metodologiasSelecionadas,
        topicos: topicosSelecionados,
        // Campos adicionais que o Gemini irá preencher (deixados vazios por enquanto)
        objetivos: "", // O Gemini preencherá
        recursos: "", // O Gemini preencherá
        desenvolvimento: "", // O Gemini preencherá
        referencias: "", // O Gemini preencherá
    };
}

// Função para construir e exibir a mensagem de confirmação
function generateConfirmationMessage() {
    collectFormData();

    if (!formData.nomeDisciplina && !formData.nomeCurso) {
        appendMessage("Por favor, preencha pelo menos o nome da disciplina ou do curso antes de continuar.", "bot");
        return;
    }

    const message = `Só para confirmar, você gostaria de criar um plano de aula para a disciplina de **${formData.nomeDisciplina || 'N/A'}** (curso de **${formData.nomeCurso || 'N/A'}**) com as seguintes informações:
    - Nível de Ensino: ${formData.nivelEnsino}
    - Formato: ${formData.formatoAula}
    - Carga Horária: ${formData.horasTotais || 'N/A'} horas (${formData.semanas || 'N/A'} semanas)
    - Referências: ${formData.numReferencias || 'N/A'} bibliográficas e ${formData.numReferenciasComp || 'N/A'} complementares.
    - Avaliação: ${formData.avaliacao || 'Não especificado'}
    - Metodologias: ${formData.metodologias || 'Não especificadas'}
    - Tópicos: ${formData.topicos || 'Não especificados'}
    
    Se as informações estiverem corretas, digite "**sim**" ou faça alguma alteração no chat.`;

    appendMessage(message, "bot"); // Mudança: A confirmação deve ser do BOT
}

async function sendMessage() {
    const message = userInput.value.trim();
    if (!message) return;

    appendMessage(message, "user");
    userInput.value = "";
    appendMessage("Pensando...", "bot");

    try {
        // Envia a mensagem do usuário e o estado atual do formulário (formData)
        const response = await fetch("http://localhost:3000/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: message, context: formData }),
        });

        const data = await response.json();
        const botMessageElement = chatMessages.lastChild;
        if (botMessageElement.innerText === "Pensando...") {
            chatMessages.removeChild(botMessageElement);
        }

        // CORREÇÃO CRÍTICA APLICADA AQUI: updatedData e htmlResponse são tratados.
        if (data.updatedData) {
            // 1. ATUALIZA OS DADOS LOCAIS COM A RESPOSTA DA IA
            formData = data.updatedData;

            // 2. ATUALIZA O PREVIEW COM O HTML RETORNADO PELO SERVIDOR
            // O servidor envia o HTML no campo 'htmlResponse'
            planOutput.innerHTML = data.htmlResponse; 

            // 3. EXIBE A RESPOSTA DO BOT
            appendMessage(data.response, "bot");
            downloadPdfBtn.style.display = "block";

        } else if (data.htmlResponse) {
            // Este caso é se o JSON retornado pelo servidor foi incompleto, mas tinha um HTML
            planOutput.innerHTML = data.htmlResponse;
            appendMessage(data.response, "bot");
            downloadPdfBtn.style.display = "block";

        } else {
            // Se a IA não entendeu, exibe a mensagem de erro E MANTÉM O CONTEXTO
            appendMessage(data.response, "bot");
            
            // Se não houver HTML, exibe o placeholder (deve ser raro após as correções no server.js)
            planOutput.innerHTML = `
                <div class="placeholder-text">
                    <h2>Seu plano de aula aparecerá aqui...</h2>
                    <p>Use o chat ao lado para interagir e gerar o plano.</p>
                </div>
            `;
            downloadPdfBtn.style.display = "none";
        }

    } catch (error) {
        console.error("Erro na comunicação com o servidor:", error);
        // Remove 'Pensando...' e exibe erro
        const botMessageElement = chatMessages.lastChild;
        if (botMessageElement && botMessageElement.innerText === "Pensando...") {
             chatMessages.removeChild(botMessageElement);
        }
        appendMessage("Desculpe, houve um erro de conexão com o servidor. Tente novamente.", "bot");
    }
}

// REMOVIDA A FUNÇÃO generatePlanFromData, pois o fluxo agora está unificado em sendMessage.
// REMOVIDA A FUNÇÃO updateFormFields (pode ser adicionada depois)

// Event listeners
generateBtn.addEventListener("click", generateConfirmationMessage);
sendBtn.addEventListener("click", sendMessage);
userInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
        sendMessage();
    }
});

// Listener para o botão de PDF (NÃO HÁ ALTERAÇÕES AQUI)
downloadPdfBtn.addEventListener("click", async () => {
    // ... (Seu código do PDF continua aqui)
    const htmlContent = planOutput.innerHTML;

  try {
    const response = await fetch("http://localhost:3000/api/generate-pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ htmlContent: htmlContent }),
    });

    if (!response.ok) {
      throw new Error("Erro na resposta do servidor.");
    }

    const pdfBlob = await response.blob();
    const url = window.URL.createObjectURL(pdfBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "plano_de_aula.pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  } catch (error) {
    console.error("Erro ao baixar o PDF:", error);
    alert("Não foi possível baixar o PDF. Tente novamente mais tarde.");
  }
});

// Aguarda o carregamento completo do DOM
document.addEventListener("DOMContentLoaded", () => {
  
  // Seleciona os elementos de controle
  const body = document.body;
  const generateBtn = document.getElementById("generate-btn");
  const configToggleBtn = document.getElementById("config-toggle-btn");

  // --- CONTROLE DO ESTADO 1 -> ESTADO 2 ---
  
  // Quando o usuário clicar em "Gerar Plano de Aula"
  if (generateBtn) {
    generateBtn.addEventListener("click", () => {
      // 1. Coleta dos dados (seu código de prompt vai aqui)
      // Ex: const tema = document.getElementById('subject').value;
      // ...
      
      // 2. Chama a IA para gerar o plano (sua lógica)
      //    (coloque o placeholder de "carregando" no painel 3)
      
      // 3. Troca a interface para o "Estado 2: Refinamento"
      body.classList.remove("view-config");
      body.classList.add("view-refine");
      
      // 4. (Opcional) Mostra o botão de download
      // const downloadBtn = document.getElementById('download-pdf-btn');
      // downloadBtn.style.display = 'flex';
    });
  }

  // --- CONTROLE DO ESTADO 2 -> ESTADO 1 ---
  
  // Quando o usuário (no Estado 2) clicar em "Configurações"
  if (configToggleBtn) {
    configToggleBtn.addEventListener("click", () => {
      // Troca a interface de volta para o "Estado 1: Configuração"
      body.classList.remove("view-refine");
      body.classList.add("view-config");
    });
  }

  // (Seu código de chat (send-btn) e download-pdf-btn vai aqui...)
  
});

// A função updateFormFields não é mais necessária para o fluxo principal, mas é mantida aqui.
/*
function updateFormFields(data) {
    document.getElementById("nivel-ensino").value = data.nivelEnsino;
    document.getElementById("formato-aula").value = data.formatoAula;
    document.getElementById("nome-curso").value = data.nomeCurso;
    document.getElementById("nome-disciplina").value = data.nomeDisciplina;
    document.getElementById("horas-totais").value = data.horasTotais;
    document.getElementById("semanas").value = data.semanas;
    document.getElementById("num-referencias").value = data.numReferencias;
    document.getElementById("num-referencias-comp").value = data.numReferenciasComp;

    // Lógica para atualizar os checkboxes
    const avaliacaoCheckboxes = document.querySelectorAll('input[name="avaliacao"]');
    avaliacaoCheckboxes.forEach(cb => {
        cb.checked = data.avaliacao.includes(cb.value);
    });
    // Você pode precisar de uma lógica para "outros" métodos de avaliação
}
*/