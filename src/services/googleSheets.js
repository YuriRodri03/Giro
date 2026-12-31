// src/services/googleSheets.js

export const EVENTO_SESSAO_EXPIRADA = 'giro:sessao-expirada';

export class GoogleSheetsError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = 'GoogleSheetsError';
    this.status = status;
    this.isAuthError = status === 401;
  }
}

const CABECALHOS_PADRAO = {
  Estoque: ['ID', 'Data Cadastro', 'Produto', 'Quantidade', 'Preço Unitário'],
  Vendas: [
    'ID',
    'Data',
    'Produto(s)',
    'Quantidade',
    'Valor Unitário',
    'Total',
    'ID Cliente',
    'Forma Pagamento',
    'Parcelas',
    'Valor Entrada',
    'Venc. 1ª Parcela',
    'Status Pagamento',
  ],
  Clientes: [
    'ID',
    'Data Cadastro',
    'Nome',
    'CPF',
    'Data Nascimento',
    'Telefone',
    'E-mail',
    'Estado',
    'Cidade',
    'Endereço',
  ],
  Despesas: ['ID', 'Data', 'Descrição', 'Categoria', 'Valor', 'Status'],
};

const sheetIdCache = new Map();

const notificarSeExpirado = (status) => {
  if (status === 401 && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EVENTO_SESSAO_EXPIRADA));
  }
};

const fetchGoogle = async (url, options = {}) => {
  const response = await fetch(url, options);
  if (!response.ok) {
    notificarSeExpirado(response.status);
    const corpo = await response.text().catch(() => '');
    throw new GoogleSheetsError(
      `Erro HTTP ${response.status} na API Google: ${corpo || response.statusText}`,
      response.status
    );
  }
  return response.json();
};

export const ehLinhaCabecalho = (linha) => {
  if (!Array.isArray(linha) || linha.length === 0) return true;
  const primeiraCelula = String(linha[0] ?? '').trim().toUpperCase();
  return primeiraCelula === '' || primeiraCelula === 'ID';
};

export const criarPlanilhaBase = async (token, nomeDaLoja) => {
  try {
    const data = await fetchGoogle('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: {
          title: `Base de Dados - ${nomeDaLoja}`,
          locale: 'pt_BR',
        },
        sheets: [
          { properties: { title: 'Estoque' } },
          { properties: { title: 'Vendas' } },
          { properties: { title: 'Clientes' } },
          { properties: { title: 'Despesas' } },
        ],
      }),
    });

    const idPlanilha = data.spreadsheetId || null;
    if (!idPlanilha) return null;

    // Cacheia os sheetIds recém-criados
    if (Array.isArray(data.sheets)) {
      data.sheets.forEach((s) => {
        sheetIdCache.set(`${idPlanilha}:${s.properties.title}`, s.properties.sheetId);
      });
    }

    // Insere os cabeçalhos iniciais em uma única chamada em lote
    try {
      await fetchGoogle(
        `https://sheets.googleapis.com/v4/spreadsheets/${idPlanilha}/values:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            valueInputOption: 'RAW',
            data: Object.entries(CABECALHOS_PADRAO).map(([aba, colunas]) => ({
              range: `${aba}!A1`,
              values: [colunas],
            })),
          }),
        }
      );
    } catch (erroCabecalho) {
      console.warn('Planilha criada, mas não foi possível preencher cabeçalhos:', erroCabecalho);
    }

    return idPlanilha;
  } catch (error) {
    console.error('Erro ao criar a planilha:', error);
    return null;
  }
};

export const adicionarLinha = async (token, idPlanilha, nomeAba, valores) => {
  try {
    return await fetchGoogle(
      `https://sheets.googleapis.com/v4/spreadsheets/${idPlanilha}/values/${encodeURIComponent(nomeAba)}:append?valueInputOption=RAW`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [valores] }),
      }
    );
  } catch (error) {
    console.error(`Erro ao salvar na aba ${nomeAba}:`, error);
    return null;
  }
};

export const lerAba = async (token, idPlanilha, nomeAba, { propagarErro = false } = {}) => {
  try {
    const data = await fetchGoogle(
      `https://sheets.googleapis.com/v4/spreadsheets/${idPlanilha}/values/${encodeURIComponent(nomeAba)}?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return data.values || [];
  } catch (error) {
    console.error(`Erro ao ler a aba ${nomeAba}:`, error);
    if (propagarErro) throw error;
    return [];
  }
};

export const buscarPlanilhaExistente = async (token, { propagarErro = false } = {}) => {
  try {
    const query = encodeURIComponent(
      "mimeType='application/vnd.google-apps.spreadsheet' and name contains 'Base de Dados - ' and trashed = false"
    );

    const data = await fetchGoogle(
      `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)&orderBy=createdTime desc`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    if (data.files && data.files.length > 0) {
      return data.files[0];
    }
    return null;
  } catch (error) {
    console.error('Erro ao buscar planilha no Drive:', error);
    if (propagarErro) throw error;
    return null;
  }
};

// ============================================================================
// FUNÇÕES AVANÇADAS: EDITAR, EDITAR EM LOTE E DELETAR
// ============================================================================

const encontrarIndiceDaLinha = async (token, idPlanilha, nomeAba, idBusca) => {
  const dados = await lerAba(token, idPlanilha, nomeAba, { propagarErro: true });
  return dados.findIndex((linha) => String(linha?.[0]) === String(idBusca));
};

const obterIdDaAbaNumerico = async (token, idPlanilha, nomeAba) => {
  const chaveCache = `${idPlanilha}:${nomeAba}`;
  if (sheetIdCache.has(chaveCache)) {
    return sheetIdCache.get(chaveCache);
  }

  const data = await fetchGoogle(
    `https://sheets.googleapis.com/v4/spreadsheets/${idPlanilha}?fields=sheets.properties(sheetId,title)`,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (Array.isArray(data.sheets)) {
    data.sheets.forEach((s) => {
      sheetIdCache.set(`${idPlanilha}:${s.properties.title}`, s.properties.sheetId);
    });
  }

  return sheetIdCache.has(chaveCache) ? sheetIdCache.get(chaveCache) : null;
};

export const editarLinha = async (token, idPlanilha, nomeAba, idItem, novosValores) => {
  try {
    const indice = await encontrarIndiceDaLinha(token, idPlanilha, nomeAba, idItem);
    if (indice === -1) throw new Error('Item não encontrado na planilha.');

    const numeroDaLinha = indice + 1;
    return await fetchGoogle(
      `https://sheets.googleapis.com/v4/spreadsheets/${idPlanilha}/values/${encodeURIComponent(nomeAba)}!A${numeroDaLinha}?valueInputOption=RAW`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [novosValores] }),
      }
    );
  } catch (error) {
    console.error(`Erro ao editar linha em ${nomeAba}:`, error);
    return null;
  }
};

/**
 * Atualiza múltiplas linhas de uma mesma aba em uma única chamada batchUpdate,
 * evitando múltiplas leituras e reduzindo risco de atingir o limite de taxa do Sheets.
 */
export const editarMultiplasLinhas = async (token, idPlanilha, nomeAba, atualizacoes) => {
  if (!Array.isArray(atualizacoes) || atualizacoes.length === 0) return { sucesso: true };

  try {
    const dados = await lerAba(token, idPlanilha, nomeAba, { propagarErro: true });
    const indicePorId = new Map();
    dados.forEach((linha, idx) => {
      if (linha?.[0] !== undefined && linha?.[0] !== null) {
        indicePorId.set(String(linha[0]), idx);
      }
    });

    const ranges = [];
    for (const { id, valores } of atualizacoes) {
      const idx = indicePorId.get(String(id));
      if (idx !== undefined) {
        ranges.push({
          range: `${nomeAba}!A${idx + 1}`,
          values: [valores],
        });
      }
    }

    if (ranges.length === 0) return null;

    return await fetchGoogle(
      `https://sheets.googleapis.com/v4/spreadsheets/${idPlanilha}/values:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          valueInputOption: 'RAW',
          data: ranges,
        }),
      }
    );
  } catch (error) {
    console.error(`Erro ao editar múltiplas linhas em ${nomeAba}:`, error);
    return null;
  }
};

export const deletarLinha = async (token, idPlanilha, nomeAba, idItem) => {
  try {
    const indice = await encontrarIndiceDaLinha(token, idPlanilha, nomeAba, idItem);
    if (indice === -1) throw new Error('Item não encontrado na planilha.');

    const sheetId = await obterIdDaAbaNumerico(token, idPlanilha, nomeAba);
    if (sheetId === null) throw new Error('Aba não encontrada na planilha.');

    return await fetchGoogle(
      `https://sheets.googleapis.com/v4/spreadsheets/${idPlanilha}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [
            {
              deleteDimension: {
                range: {
                  sheetId,
                  dimension: 'ROWS',
                  startIndex: indice,
                  endIndex: indice + 1,
                },
              },
            },
          ],
        }),
      }
    );
  } catch (error) {
    console.error(`Erro ao deletar linha em ${nomeAba}:`, error);
    return null;
  }
};