const path = require("path");
const puppeteer = require("puppeteer");
const express = require("express");
const cors = require("cors");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const app = express();
const port = 3000;

// LINHA 14: SUBSTITUA "YOUR_API_KEY" PELA SUA CHAVE REAL.
const genAI = new GoogleGenerativeAI("AIzaSyBOXjtWp2UYCOGVfcbkuN3TUBq3myWAbdM"); 
const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

app.use(express.static(path.join(__dirname)));
app.use(cors());
app.use(express.json());

// Função para adicionar um atraso
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Função para gerar o HTML do plano de aula a partir do JSON, agora com estilos do PDF injetados
function generateHtmlFromContext(data) {
    // ESTILOS DE CSS DO PDF INJETADOS DIRETAMENTE (ALTAMENTE REFINADOS)
    const pdfStyles = `
        /* GARANTE A FONTE CLÁSSICA E ACADÊMICA */
        body {
            font-family: 'Times New Roman', Times, serif;
            margin: 0;
            padding: 0;
        }
        * {
            box-sizing: border-box;
        }

        /* CONFIGURAÇÃO DA PÁGINA A4 COM MARGEM E MARCA D'ÁGUA */
        .page {
            position: relative;
            /* Margem de 20mm do Puppeteer + 10mm de padding interno para o conteúdo */
            padding: 10mm; 
            min-height: 277mm; /* Altura A4 - 20mm de margem superior/inferior */
            display: block; 
            background-color: white; 
        }

        /* MARCA D'ÁGUA: Corrigida para ser mais robusta */
        .page::before {
            content: "Este documento só tem validade para divulgação, não tem valor legal.";
            position: absolute;
            top: 50%;
            left: 50%;
            width: 150%; /* Aumenta a largura para cobrir melhor */
            height: 100%;
            font-size: 2.2em; /* Tamanho da fonte mais fiel */
            color: #000; 
            opacity: 0.15; /* Aumenta a opacidade para maior visibilidade */
            transform: translate(-50%, -50%) rotate(-45deg); /* Rotação padrão */
            z-index: -1; /* CRÍTICO: Move para trás do conteúdo */
            pointer-events: none;
            text-align: center;
            white-space: pre-wrap;
            font-weight: bold;
        }
        
        /* ESTILOS DO CABEÇALHO DA INSTITUIÇÃO */
        .header { 
            text-align: center; 
            margin-bottom: 15px; /* Espaçamento menor */
            padding-bottom: 5px;
        }
        .header h4 { margin: 0; font-size: 1em; font-weight: bold; }
        .header p { margin: 1px 0; font-size: 0.8em; }
        .header hr { 
            margin-top: 10px; 
            border: none;
            border-top: 2px solid #000;
        }
        .header h3 {
            margin-top: 5px;
        }

        /* BARRA DE INFORMAÇÕES DO CURSO/DISCIPLINA */
        .info-bar { 
            display: flex; 
            justify-content: space-between; 
            margin-bottom: 15px; 
            font-weight: bold;
            border: 1px solid #000; 
            padding: 5px 8px; /* Reduz o padding vertical */
            font-size: 0.9em;
        }
        .info-bar p { margin: 0; white-space: nowrap; }

        /* ESTILOS DAS SEÇÕES PRINCIPAIS (OBJETIVOS, EMENTA, etc.) */
        .section { 
            border: 1px solid #000; 
            margin-bottom: 10px; /* Reduz o espaçamento entre seções */
        }
        .section-title { 
            font-weight: bold; 
            text-decoration: underline; 
            padding: 5px 10px;
            background-color: white;
            border-bottom: 1px solid #000;
            font-size: 1em; /* Tamanho padrão */
        }
        .content-box { 
            padding: 8px 10px; /* Reduz o padding interno */
            white-space: pre-wrap; 
            font-size: 0.9em;
            line-height: 1.3; /* Espaçamento de linha mais apertado */
        }
        .page ul { 
            padding-left: 15px; 
            margin: 0; 
            list-style: disc; /* Bolinhas padrão */
        } 
        .page li { 
            margin-bottom: 3px; 
            font-size: 0.9em;
        }

        /* Checklist Formatting (SIM/NÃO) */
        .checklist-item {
            margin-bottom: 2px;
            font-size: 0.9em;
            font-weight: 500;
            line-height: 1.5;
        }
        .checklist-item .checked-box {
            font-size: 1em;
            font-weight: normal;
            margin: 0 4px;
        }
        .content-box br {
            display: block;
            content: "";
            margin-top: 0.5em; /* Espaçamento entre as linhas/topicos */
        }
    `;

    // Função auxiliar e processamento de dados (MANTIDO IGUAL)
    const formatChecklist = (contentArray, allPossibleOptions) => {
        let html = '';
        const activeItems = (Array.isArray(contentArray) ? contentArray : (contentArray || '').split(',')).map(item => item.trim().toLowerCase()).filter(item => item.length > 0);
        
        const allOptions = allPossibleOptions || [
            'Exposição Dialogada', 'Estudo de caso', 'Trabalho de grupo', 
            'Seminário', 'Debate', 'Aula invertida', 'TBL', 'PBL', 
            'Tempestade Cerebral (Brainstorming)', 'Mapa Conceptual', 'Dramatização/ Role Play', 'Painel', 'Fórum'
        ];
        
        const allItemsToShow = Array.from(new Set([...allOptions.map(o => o.toLowerCase()), ...activeItems]));

        allItemsToShow.forEach(optionLowerCase => {
            const optionDisplay = allOptions.find(o => o.toLowerCase() === optionLowerCase) || optionLowerCase.toUpperCase();
            const isChecked = activeItems.includes(optionLowerCase);
            if (optionLowerCase.length > 0) {
                 // Usa o formato exatamente como no PDF de exemplo: SIM [X] NÃO []
                 html += `<div class="checklist-item">
                            ${optionDisplay.toUpperCase()}: SIM <span class="checked-box">${isChecked ? '&#9746;' : '&#9744;'}</span> / NÃO <span class="checked-box">${!isChecked ? '&#9746;' : '&#9744;'}</span>
                         </div>`;
            }
        });
        
        return html;
    };

    const allMetodologias = ['Exposição Dialogada', 'Estudo de caso', 'Trabalho de grupo', 'Seminário', 'Debate', 'Aula invertida', 'TBL', 'PBL', 'Tempestade Cerebral (Brainstorming)', 'Mapa Conceitual', 'Dramatização/ Role Play', 'Painel', 'Fórum'];
    const allAvaliacoes = ['Prova Discursiva', 'Prova Prática', 'Prova de Múltipla Escolha', 'Prova Oral', 'Trabalho de Pesquisa'];

    const metodologiasLista = typeof data.metodologias === 'string' ? data.metodologias.split(',').map(item => item.trim()) : data.metodologias;
    const avaliacaoLista = typeof data.avaliacao === 'string' ? data.avaliacao.split(',').map(item => item.trim()) : data.avaliacao;

    const objetivosHtml = data.objetivos ? (Array.isArray(data.objetivos) ? data.objetivos.map(o => `<li>${o}</li>`).join('') : data.objetivos.split('\n').map(o => `<li>${o.trim()}</li>`).join('')) : 'N/A';
    const desenvolvimentoHtml = data.desenvolvimento ? data.desenvolvimento.replace(/\n/g, '<br>') : 'N/A';
    const topicosHtml = data.topicos ? data.topicos.replace(/,/g, '<br>') : 'N/A';
    const recursosHtml = data.recursos ? data.recursos.replace(/\n/g, '<br>') : 'N/A';
    const referenciasHtml = data.referencias ? data.referencias.replace(/\n/g, '<br>') : 'N/A';
    
    const referenciasArray = (referenciasHtml || '').split('<br>').filter(line => line.trim().length > 0);
    const basicas = referenciasArray.slice(0, data.numReferencias || 3).join('<br>') || 'N/A';
    const complementares = referenciasArray.slice(data.numReferencias || 3).join('<br>') || 'N/A';

    const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Plano de Aula - ${data.nomeDisciplina}</title>
            <style>${pdfStyles}</style> </head>
        <body>
            <div class="page">
                <div class="header">
                    <h4>UNIVERSIDADE JOSÉ DO ROSÁRIO VELLANO</h4>
                    <p>Reconhecida pela Portaria do MEC n.º 605 de 13/12/88 | Publicada no D.O.U. em 15/12/88</p>
                    <hr>
                    <h3>PLANO DE ENSINO</h3>
                </div>

                <div class="info-bar">
                    <p>CURSO: ${data.nomeCurso || 'N/A'}</p>
                    <p>DISCIPLINA: ${data.nomeDisciplina || 'N/A'}</p>
                    <p>C/H: ${data.horasTotais || 'N/A'}</p>
                    <p>SEMESTRE: ${data.semanas ? Math.ceil(data.semanas / 20) : 'N/A'}</p> 
                    <p>FORMATO: ${data.formatoAula || 'N/A'}</p>
                </div>

                <div class="section">
                    <div class="section-title">OBJETIVOS:</div>
                    <div class="content-box">
                        <ul>${objetivosHtml}</ul>
                    </div>
                </div>

                <div class="section">
                    <div class="section-title">METODOLOGIA:</div>
                    <div class="content-box">
                        ${formatChecklist(metodologiasLista, allMetodologias)}
                    </div>
                </div>

                <div class="section">
                    <div class="section-title">EMENTA:</div>
                    <div class="content-box">
                        ${topicosHtml}
                    </div>
                </div>

                <div class="section">
                    <div class="section-title">RECURSOS AUXILIARES:</div>
                    <div class="content-box">
                        ${recursosHtml}
                    </div>
                </div>
                
                <div class="section">
                    <div class="section-title">DESENVOLVIMENTO DA AULA:</div>
                    <div class="content-box">
                        ${desenvolvimentoHtml}
                    </div>
                </div>

                <div class="section">
                    <div class="section-title">AVALIAÇÃO:</div>
                    <div class="content-box">
                        ${formatChecklist(avaliacaoLista, allAvaliacoes)}
                    </div>
                </div>
                
                <div class="section">
                    <div class="section-title">BIBLIOGRAFIA BÁSICA:</div>
                    <div class="content-box">
                        ${basicas}
                    </div>
                </div>
                
                 <div class="section">
                    <div class="section-title">BIBLIOGRAFIA COMPLEMENTAR:</div>
                    <div class="content-box">
                        ${complementares}
                    </div>
                </div>
            </div>
        </body>
        </html>
    `;

    return htmlContent;
}

// Endpoint principal para o chat.
// LINHAS 97 a 130: Aqui está a lógica reforçada.
app.post("/api/chat", async (req, res) => {
  const { message, context } = req.body;
  
  // PROMPT REFORÇADO PARA O COMANDO 'GERAR'
  const prompt = `
    Você é um assistente de IA para um gerador de plano de aula. Sua tarefa é analisar a mensagem do usuário e o contexto atual. Você deve retornar um objeto JSON **estritamente e somente** com dois campos: 'comando' e 'dados'.

    - O campo 'comando' deve conter a intenção do usuário: 'ALTERAR', 'GERAR' ou 'INVALIDO'.
    - O campo 'dados' deve ser o objeto JSON do plano de aula atualizado com base na intenção.

    **Comando de Alteração ('ALTERAR'):**
    Se a mensagem for uma instrução para alterar, adicionar ou remover um dado (ex: 'mude a carga horária para 60'), o campo 'comando' deve ser 'ALTERAR'. O campo 'dados' deve ser o objeto JSON do plano de aula com as alterações aplicadas. **Após qualquer alteração nos dados do formulário ('nomeDisciplina', 'horasTotais', 'metodologias', etc.), você DEVE re-gerar os campos 'objetivos', 'recursos', 'desenvolvimento' e 'referencias' para que eles reflitam as mudanças.**

    **Comando de Geração ('GERAR'):**
    Se a mensagem for uma confirmação final, como "sim", "ok" ou "pode gerar", o campo 'comando' deve ser 'GERAR'. **Para este comando, você DEVE preencher todos os campos vazios de conteúdo** ('objetivos', 'recursos', 'desenvolvimento', 'referencias') com base nos dados do formulário ('nivelEnsino', 'nomeDisciplina', 'metodologias', etc.) e retornar o JSON completo no campo 'dados'.

    **Comando de Falha ('INVALIDO'):**
    Se a mensagem não se encaixar em nenhuma das categorias, o campo 'comando' deve ser 'INVALIDO'. O campo 'dados' deve ser o objeto JSON do contexto original, sem nenhuma alteração.

    Os campos do JSON que você DEVE manipular (e gerar conteúdo para os campos em negrito) são: 'nivelEnsino', 'formatoAula', 'nomeCurso', 'nomeDisciplina', 'horasTotais', 'semanas', 'numReferencias', 'numReferenciasComp', 'avaliacao', 'metodologias', 'topicos', **'objetivos'**, **'recursos'**, **'desenvolvimento'**, **'referencias'**.

    Para os campos 'avaliacao', 'metodologias' e 'topicos', que são listas, se o usuário pedir para adicionar um novo item, você deve incluir esse item na lista existente, separados por vírgula. Se o usuário pedir para remover, você deve remover o item da lista. Se o usuário pedir para alterar o campo para um novo valor, você deve substituir o valor antigo pelo novo. **Seja robusto na interpretação de sinônimos (ex: 'carga horária', 'horas totais', 'horas do plano' se referem a 'horasTotais')**.

    ---
    Contexto do Plano de Aula (dados atuais):
    ${JSON.stringify(context, null, 2)}

    Mensagem do usuário: "${message}"

    Sua resposta (somente o objeto JSON completo):
  `;


  let updatedData = context;
  let retryCount = 0;
  const maxRetries = 3;

  while (retryCount < maxRetries) {
    try {
      const aiResponse = await model.generateContent(prompt);
      const textResponse = aiResponse.response.text().trim();
      
      const cleanedResponse = textResponse.replace(/```json\n?|```/g, "").trim();
      
      try {
        const responseJson = JSON.parse(cleanedResponse);
        const command = responseJson.comando;
        // Assume que 'dados' é o plano de aula atualizado
        updatedData = responseJson.dados;

        let confirmationMessage = "";
        let htmlResponse = "";

        if (command === "GERAR") {
            // MENSAGEM AJUSTADA PARA O PROBLEMA 'undefined'
            confirmationMessage = "Plano de aula gerado com sucesso! Utilize o botão 'Baixar PDF' para finalizar.";
            // GERAÇÃO DE HTML GARANTIDA AQUI
            htmlResponse = generateHtmlFromContext(updatedData); 
        } else if (command === "ALTERAR") {
            confirmationMessage = "Entendido! O plano ao lado foi atualizado. Posso ajudar com algo mais?";
            // GERAÇÃO DE HTML GARANTIDA AQUI
            htmlResponse = generateHtmlFromContext(updatedData);
        } else { // INVALIDO
            confirmationMessage = "Desculpe, não entendi. Por favor, tente novamente com uma solicitação mais clara. Para gerar o plano, digite 'sim'.";
            // GERAÇÃO DE HTML GARANTIDA AQUI (Com contexto original)
            htmlResponse = generateHtmlFromContext(context);
            updatedData = context;
        }

        // SEMPRE envia o htmlResponse, resolvendo o 'undefined'
        res.json({ response: confirmationMessage, updatedData: updatedData, htmlResponse: htmlResponse });
        return;

      } catch (e) {
        // CASO DE ERRO DE PARSE: GARANTIMOS O HTML DE CONTEXTO
        console.error("Erro ao parsear JSON da IA:", textResponse);
        const invalidMessage = "Desculpe, não entendi. Houve um erro no processamento. Por favor, tente novamente.";
        
        // Garante que o preview use o CONTEXTO ORIGINAL (dados do formulário)
        const htmlResponse = generateHtmlFromContext(context); 
        res.json({ response: invalidMessage, updatedData: context, htmlResponse: htmlResponse });
        return;
      }
      
    } catch (error) {
      if (error.status === 429 && retryCount < maxRetries - 1) {
        retryCount++;
        const delayMs = Math.pow(2, retryCount) * 1000 + Math.random() * 1000;
        console.warn(`Erro 429. Tentando novamente em ${delayMs}ms... (Tentativa ${retryCount} de ${maxRetries})`);
        await delay(delayMs);
      } else {
        console.error("Erro na API do Gemini:", error);
        res.status(500).json({ error: "Erro ao processar a solicitação após várias tentativas. Verifique a chave e o nome do modelo." });
        return;
      }
    }
  }

  res.status(500).json({ error: "Erro ao processar a solicitação após várias tentativas." });
});

app.listen(port, () => {
  console.log(`Servidor rodando em http://localhost:${port}`);
});

// ... (O restante do código para /api/generate-pdf permanece o mesmo)
app.post("/api/generate-pdf", async (req, res) => {
  const { htmlContent } = req.body;

  if (!htmlContent) {
    return res.status(400).send("Conteúdo HTML não fornecido.");
  }

  try {
    const browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();

    // O Puppeteer carrega o arquivo CSS externo devido à linha:
    // <link rel="stylesheet" href="${__dirname}/stylePlano.css">
    await page.setContent(htmlContent, { waitUntil: "networkidle0" });

    const pdf = await page.pdf({
      format: "A4",
      printBackground: true, // ESTA LINHA É CRÍTICA!
      margin: { top: "20mm", right: "20mm", bottom: "20mm", left: "20mm" },
    });

    await browser.close();

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="plano_de_aula.pdf"'
    );
    res.send(pdf);
  } catch (error) {
    console.error("Erro ao gerar o PDF:", error);
    res.status(500).send("Erro ao gerar o PDF. Por favor, tente novamente.");
  }
});
