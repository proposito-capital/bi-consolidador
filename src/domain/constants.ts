export const CLASSES_EST: Record<string, string> = {
  Pos: 'Pós-fixado (CDI)',
  Infl: 'Inflação (IPCA+)',
  Pre: 'Pré-fixado',
  Acoes: 'Ações Brasil',
  FII: 'FIIs e Fiagro',
  Alt: 'Alternativos (FIP / PE)',
  MM: 'Multimercado',
  Intl: 'Internacional',
  Cripto: 'Criptoativos',
  Caixa: 'Caixa e liquidez',
  Outros: 'Não identificado'
};

export const CONTRAPARTES: Record<string, string> = {
  Sob: 'Risco Soberano', Banc: 'Crédito Bancário (FGC)', Corp: 'Crédito Corporativo', Estr: 'Crédito Estruturado',
  FRF: 'Fundos de Renda Fixa', Acoes: 'Ações (Risco de Mercado)', Alt: 'Alternativos (FIP / PE)', Imob: 'Imobiliário (FIIs / Fiagro)',
  MM: 'Fundos Multimercado', Intl: 'Internacional', Cripto: 'Criptoativos', Caixa: 'Caixa / Liquidez', Deriv: 'Derivativo', Outros: 'Não identificado'
};

export const HORIZONTES: Record<string, [string, string]> = {
  C: ['Curto prazo', 'Liquidez diária'],
  M: ['Médio prazo', 'Até 2 anos'],
  L: ['Longo prazo', 'Acima de 2 anos']
};

export const JANELAS: Record<string, string> = {
  dia: 'Diária (D+0 / D+1)',
  prev: 'Previdência (resgate em dias)',
  bolsa: 'Bolsa (D+2)',
  cot: 'Fundos com cotização',
  venc: 'Até o vencimento'
};

export const NOME_INST: Record<string, string> = {
  BTG: 'BTG Pactual',
  XP: 'XP Investimentos',
  Safra: 'Banco Safra',
  Caixa: 'Caixa Econômica Federal',
  Nomad: 'Nomad Global (USD)',
  Rhino: 'Rhino Securitizadora'
};

export const TIPOS: Record<string, string> = {
  EQ: 'Ações / Stocks',
  ETF: 'ETFs',
  REIT: 'Real Estate (REITs)',
  BOND: 'Bonds (Renda Fixa USD)',
  CASH: 'Saldo em Dólar'
};

export const PALETA_DG = ['#0A1F44', '#1F4E87', '#2E6FB7', '#4A86C5', '#7FA6D3', '#3C4A5E', '#5C6B80', '#8995A8', '#A9C3E2', '#B9C4D2'];

export const RAMPA = ['#cfe0f5', '#b7d3f6', '#9ec5f4', '#86b6ef', '#6da7ec', '#5598e7', '#3987e5', '#2a78d6', '#256abf', '#1c5cab', '#184f95', '#104281', '#0A1F44'];

export const CHAVE_FONTES = 'bi-base-clientes:fontes';
export const CHAVE_CAD = 'bi-base-clientes:cadastro-extra';
export const CHAVE_HIST = 'bi-base-clientes:historico';
export const CHAVE_PASTA = 'bi-base-clientes:pasta-dono';
export const CHAVE_CAD_ARQ = 'bi-base-clientes:cadastro-arquivo';
export const CHAVE_USUARIO = 'bi-base-clientes:usuario';
export const CHAVE_VERSAO = 'bi-base-clientes:versao-vista';

export const VERSOES_BI = [
  { versao: '2026.12.08b', data: '2026-12-08', autor: 'Vinicius + Claude', mudancas: [
    'Janela "Extratos": com as planilhas do BTG de dois escritórios, cada uma tem o seu botão Remover; novo botão "Remover tudo".',
  ] },
  { versao: '2026.12.08', data: '2026-12-08', autor: 'Vinicius + Claude', mudancas: [
    'Planilhas de posição do BTG de escritórios diferentes (ex.: assessoria e carteira administrada) ficam juntas no B.I.; a do mesmo escritório substitui a anterior, e conta que aparece nas duas usa a planilha mais recente.',
  ] },
  { versao: '2026.12.01e', data: '2026-12-01', autor: 'Vinicius + Claude', mudancas: [
    'Planilha de posição de outra instituição (coluna "Instituição", ex.: debêntures privadas) entra ao lado da planilha do BTG, sem substituí-la.',
    'Ativos em alerta: Rhino e ABM Partnership (devedores das debêntures privadas) também contam.',
  ] },
  { versao: '2026.12.01d', data: '2026-12-01', autor: 'Vinicius + Claude', mudancas: [
    'Ativos em alerta: filtro "PL da conta" (ex.: só contas acima de R$ 100 mil), que vale para os totais, os quadros, a lista e o Excel.',
  ] },
  { versao: '2026.12.01c', data: '2026-12-01', autor: 'Vinicius + Claude', mudancas: [
    'Nova aba "Ativos em alerta": contas com pelo menos um ativo Apex, APX, Carbyne, Contea ou Moma, por banker, da maior para a menor em PL, livres e com ativo, com o detalhe de cada ativo (valor e % do PL) e download em Excel.',
    'A planilha de posição passa a guardar o Assessor (banker) de cada conta.',
  ] },
  { versao: '2026.12.01b', data: '2026-12-01', autor: 'Vinicius + Claude', mudancas: [
    'O B.I. volta a ser o construído pela Propósito, agora no repositório da empresa (proposito-capital/bi-consolidador).',
    'Saem as funções que não fazem parte do B.I.: Políticas de investimento (e as telas de alocação e risco de crédito contra a política), Base de Clientes (CRM / plano de negócio), cockpit, Fund Guide, leitor do Relatório de Performance e os botões "Posição diária" / "Extrato fechado".',
    'O relatório volta a ter a seção "Contraparte" e as categorias de risco originais (FIP em Alternativos, FII em Imobiliário).',
  ] },
  { versao: '2026.11.11', data: '2026-11-11', autor: 'Vinicius + Claude', mudancas: [
    'ETF 5PRE11 (IT Now Pré) passa a ter estratégia Pré-fixado em todas as telas (o BTG manda como Renda Variável). Vale também para os extratos já carregados.',
  ] },
  { versao: '2026.11.04', data: '2026-11-04', autor: 'Vinicius + Claude', mudancas: [
    'Ativo e alocação: novo modo "Por classe". Escolha uma classe ou estratégia (ex.: Renda Variável) e veja a distribuição, os ativos que a compõem e a posição de cada cliente, com download em Excel e PDF.',
  ] },
  { versao: '2026.10.27', data: '2026-10-27', autor: 'Vinicius + Claude', mudancas: [
    'Compromissadas aparecem como liquidez D+0 (curto prazo), com o nome "Compromissada" (antes saíam como debênture até o vencimento).',
    'CDBs de liquidez diária ficam juntos numa linha só ("CDB BTG Pactual — liquidez diária — N papéis"), sem separar por vencimento, e saem do quadro de papéis com vencimento.',
  ] },
  { versao: '2026.10.19', data: '2026-10-19', autor: 'Vinicius + Claude', mudancas: [
    'Casas gestoras: Carbyne, BRM e Apex aparecem juntas numa linha só ("Carbyne / BRM / Apex").',
  ] },
  { versao: '2026.10.15c', data: '2026-10-15', autor: 'Vinicius + Claude', mudancas: [
    'Versão unificada no repositório bi-consolidador-main: as melhorias de 14 e 15/10 entram na estrutura Vite + TypeScript.',
    'A barra acima das abas voltou: planilha do BTG carregada (arquivo, posição, lida em) com Extratos, Políticas, Atualizar com a pasta e + Anexar extrato.',
    'Vários arquivos anexados de uma vez: a planilha diária do BTG é lida primeiro, depois os extratos (assim o cliente já aparece como existente na conferência). O tipo de cada arquivo vem da extensão.',
    'Extratos: "Substituir" e "Remover" (inclusive da planilha do BTG) funcionam a partir da janela Extratos.',
    'Clientes com o mesmo primeiro nome não se misturam (conta ao lado do nome; nome completo pedido ao anexar); aviso com "Carregar grupos.js" quando faltam os nomes completos.',
    'Diagnóstico: quadro "Posição por conta e instituição" com o titular de cada conta (PF/PJ); coluna "Titular da conta" no Editar cadastro.',
    'PF e PJ no mesmo banco não se substituem; leitor do PDF "Detalhes das Debêntures"; "Saldo em conta" em primeiro lugar em Ativo e alocação.',
  ] },
  { versao: '2026.10.15', data: '2026-10-15', autor: 'Gestão de Engenharia + Analista', mudancas: [
    'Fase 2 (Vite + TypeScript): Decomposição integral do monólito em módulos limpos (/domain, /parsers, /components, /styles).',
    'Separação das regras de negócios fiduciárias da manipulação de interface DOM.',
    'Testes automatizados com Vitest para cálculos de precisão e leitores de extratos.',
  ] },
  { versao: '2026.10.14', data: '2026-10-14', autor: 'Gestão de Engenharia + Analista', mudancas: [
    'Precisão Numérica Financeira Total (BigNumber): Extensão da precisão aritmética matemática para todas as rotinas do sistema (cálculos de tabelas do PDF, horizontes de prazo C/M/L, agregação de contas/clientes/famílias, fatias de roscas e rebalanceamento), eliminando completamente resíduos de ponto flutuante IEEE-754.',
  ] },
  { versao: '2026.10.10b', data: '2026-10-10', autor: 'Gestão de Engenharia + Analista', mudancas: [
    'Blindagem de Segurança (SRI): Hashes de integridade SHA-384 em scripts de CDN (xlsx, bignumber, pdf.js, tesseract) para neutralizar risco de adulteração de código.',
    'Precisão Numérica Financeira: Integração da biblioteca bignumber.js eliminando resíduos de ponto flutuante IEEE-754 em somas de patrimônio e conversão cambial PTAX.',
    'Persistência Robusta: Migração do armazenamento de extratos, posições e cadastros para IndexedDB, eliminando o erro de cota cheia de 5 MB do localStorage.',
  ] }
];

export const VERSAO_BI = VERSOES_BI[0].versao;

// "Ativo" que junta a conta corrente de cada conta (Ativo e alocação), como no print de saldos do BTG
export const SALDO_CONTA = 'Saldo em conta';

// Ativos em alerta (gestoras/emissores): conta com pelo menos um ativo cujo Produto ou Emissor (ou código sem hífen) contém um destes termos
export const TERMOS_ALERTA = ['apex', 'apx', 'carbyne', 'contea', 'moma', 'rhino', 'abm partnership'];
