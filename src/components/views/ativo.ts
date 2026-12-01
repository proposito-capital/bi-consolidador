import * as XLSX from 'xlsx';
import { $ } from '../dom';
import { esc, brl, brlCurto, inteiro, pct, num, norm } from '../formatters';
import { somaLista, somaPrecisa, subPrecisa, multPrecisa, divPrecisa } from '../../domain/precision';
import { S } from '../../domain/state';
import {
  somar,
  somarPor,
  ordenadoDesc,
  investimentos,
  valor,
  unidades
} from '../../domain/calculations';
import { kpi, kpiDG } from '../kpi';
import { SALDO_CONTA } from '../../domain/constants';
import { miniBarra, calor } from '../charts';
import { tabela, tabelaDG } from '../dom';
import { celUnidade, attrUnidade } from './carteira';
import { registrar } from '../../domain/storage';
import { IMG_LOGO_PADRAO } from './report-assets';
import { DIAG_REPORT_CSS } from '../../styles/report-styles';

export function infoAtivo() {
  const doAtivo = S.posicoes.filter(p => norm(p.nomeAtivo) === norm(S.ativo));
  return doAtivo.length
    ? { existe: true, classe: doAtivo[0].classe, subclasse: doAtivo[0].subclasse, estrategia: doAtivo[0].estrategia, doAtivo }
    : { existe: false, classe: '', subclasse: '', estrategia: '', doAtivo };
}

export function simular() {
  const contas = unidades('cliente');
  const info = infoAtivo();
  const posAtual = new Map<string, number>(),
    sub = new Map<string, number>(),
    cla = new Map<string, number>();
  const soma = (m: Map<string, number>, p: any) => m.set(p.clienteId, somaPrecisa(m.get(p.clienteId), valor(p)));
  for (const p of info.doAtivo) soma(posAtual, p);
  if (info.existe) {
    for (const p of S.posicoes) {
      if (p.classe === info.classe) soma(cla, p);
      if (p.classe === info.classe && p.subclasse === info.subclasse) soma(sub, p);
    }
  }
  let linhas = [...contas.values()].map(c => {
    const atual = posAtual.get(c.key) || 0;
    const valorAlvo = multPrecisa(c.pl, S.alvo);
    const dif = subPrecisa(valorAlvo, atual);
    const aAlocar = dif >= S.minimo && dif > 0 ? dif : 0;
    let sit: [string, string];
    if (dif <= 0) sit = ['neutro', 'Já no alvo ou acima'];
    else if (dif < S.minimo) sit = ['neutro', 'Abaixo do mínimo'];
    else if (aAlocar > c.caixa) sit = ['alerta', 'Caixa insuficiente'];
    else sit = ['ok', 'Pode alocar'];
    return {
      key: c.key,
      u: c,
      contasTxt: c.contas.join(', '),
      nome: c.nome,
      pl: c.pl,
      caixa: c.caixa,
      pCaixa: divPrecisa(c.caixa, c.pl || 1),
      atual,
      pAtual: divPrecisa(atual, c.pl || 1),
      pSub: divPrecisa(sub.get(c.key) || 0, c.pl || 1),
      pClasse: divPrecisa(cla.get(c.key) || 0, c.pl || 1),
      valorAlvo,
      aAlocar,
      pDepois: divPrecisa(somaPrecisa(atual, aAlocar), c.pl || 1),
      sitTipo: sit[0],
      situacao: sit[1]
    };
  });
  if (S.publico === 'tem') linhas = linhas.filter(l => l.atual > 0);
  if (S.publico === 'naotem') linhas = linhas.filter(l => l.atual === 0);
  return { linhas, info, posAtual, contas };
}

export function posicaoAtivos(nomes: string[]) {
  const us = unidades('cliente'),
    totalBase = somar(S.posicoes);
  const ativos = nomes.map(nome => {
    const ps = nome === SALDO_CONTA ? S.posicoes.filter(p => p.caixa) : S.posicoes.filter(p => p.nomeAtivo === nome);
    const porCli = new Map<string, number>();
    for (const p of ps) porCli.set(p.clienteId!, somaPrecisa(porCli.get(p.clienteId!), valor(p)));
    const v = somaLista([...porCli.values()]);
    const pesos = [...porCli.entries()].map(([k, x]) => divPrecisa(x, us.get(k)?.pl || 1));
    const clientes = [...porCli.entries()].map(([k, x]) => ({ nome: us.get(k)?.nome || k, p: divPrecisa(x, us.get(k)?.pl || 1) }));
    return {
      nome,
      classe: nome === SALDO_CONTA ? 'Caixa' : ps[0]?.classe || '–',
      subclasse: nome === SALDO_CONTA ? 'Conta corrente' : ps[0]?.subclasse || '–',
      porCli,
      clientes,
      v,
      media: divPrecisa(v, totalBase || 1),
      nCli: porCli.size,
      pesoMedio: pesos.length ? divPrecisa(somaLista(pesos), pesos.length) : 0,
      maior: pesos.length ? Math.max(...pesos) : 0,
      maiorNome: clientes.length ? clientes.reduce((a, c) => (c.p > a.p ? c : a)).nome : ''
    };
  });
  const vSel = somaLista(ativos, x => x.v),
    mediaSel = divPrecisa(vSel, totalBase || 1);
  const linhas = [...us.values()]
    .map(u => {
      const l: any = { key: u.key, u, nome: u.nome, contasTxt: u.contas.join(', '), pl: u.pl, total: 0 };
      ativos.forEach((a, i) => {
        const v = a.porCli.get(u.key) || 0;
        l['v' + i] = v;
        l['p' + i] = divPrecisa(v, u.pl || 1);
        l.total = somaPrecisa(l.total, v);
      });
      l.pTotal = divPrecisa(l.total, u.pl || 1);
      l.dif = subPrecisa(l.pTotal, mediaSel);
      return l;
    })
    .filter(l => l.total > 0.005);
  return { ativos, linhas, vSel, mediaSel, totalBase, nClientes: us.size };
}

export function visAtivos(R: any): string {
  const ativos = [...R.ativos].sort((a, b) => b.v - a.v);
  const cores = ['#0A1F44', '#1F4E87', '#2E6FB7', '#4A86C5', '#3C4A5E', '#5C6B80', '#7FA6D3', '#8995A8'];
  const cor = (i: number) => cores[i % cores.length];
  const maxP = Math.max(...ativos.map(a => a.maior), 0.0001);
  const anel = (n: number, tot: number) => {
    const r = 22,
      c = 2 * Math.PI * r,
      f = tot ? n / tot : 0;
    return `<svg width="58" height="58" viewBox="0 0 58 58"><circle cx="29" cy="29" r="${r}" fill="none" stroke="#E3E9F0" stroke-width="7"/>
      <circle cx="29" cy="29" r="${r}" fill="none" stroke="#1F4E87" stroke-width="7" stroke-dasharray="${(c * f).toFixed(
      2
    )} ${c.toFixed(2)}" transform="rotate(-90 29 29)"/>
      <text x="29" y="33" text-anchor="middle" font-size="13" font-weight="800" fill="#0A1F44" font-family="Manrope, sans-serif">${n}/${tot}</text></svg>`;
  };
  const barra = (rot: string, sub: string, v: number, c: string) => `<div class="va-b"><span class="r">${esc(rot)}${
    sub ? `<small title="${esc(sub)}">${esc(sub)}</small>` : ''
  }</span>
    <span class="tr"><i style="width:${((Math.max(0, v) / maxP) * 100).toFixed(1)}%;background:${c}"></i></span><span class="v">${esc(
    pct(v, 2)
  )}</span></div>`;
  const pilha =
    ativos.length > 1
      ? `<div class="va-part"><div class="va-k">Composição do total selecionado (${esc(brl(R.vSel))})</div>
    <div class="va-pilha">${ativos
      .map(
        (a, i) =>
          `<i style="width:${((a.v / (R.vSel || 1)) * 100).toFixed(2)}%;background:${cor(i)}" data-tip="${esc(
            `${a.nome}\n${brl(a.v)} • ${pct(a.v / (R.vSel || 1), 1)} do selecionado`
          )}">${a.v / (R.vSel || 1) >= 0.08 ? esc(pct(a.v / (R.vSel || 1), 0)) : ''}</i>`
      )
      .join('')}</div>
    <div class="va-pilha-leg">${ativos
      .map((a, i) => `<span style="--c:${cor(i)}">${esc(a.nome)} <b>${esc(pct(a.v / (R.vSel || 1), 1))}</b></span>`)
      .join('')}</div></div>`
      : '';

  return `<div class="vis-ativos">${pilha}<div class="va-cards">${ativos
    .map(
      (a, i) => `<div class="va-card" style="--c:${cor(i)}">
      <div class="va-topo"><div><b>${esc(a.nome)}</b><small>${esc(a.classe)} › ${esc(a.subclasse)}</small>
        <div class="va-valor">${esc(brl(a.v))}<span>${esc(pct(a.media, 2))} da base</span></div></div>
        <div class="va-anel">${anel(a.nCli, R.nClientes)}clientes<br>com posição</div></div>
      <div class="va-barras">
        ${barra('Média da carteira', '', a.media, '#B7791F')}
        ${barra('Peso médio', 'de quem tem', a.pesoMedio, '#2E6FB7')}
        ${barra('Maior peso', a.maiorNome, a.maior, '#0A1F44')}
      </div></div>`
    )
    .join('')}</div>
    <div class="va-nota">Média da carteira = peso do ativo no patrimônio total da base. Peso médio = média do peso na carteira de quem tem o ativo. As barras usam a mesma escala em todos os cartões.</div></div>`;
}

export function renderPosicao(nomes: string[]) {
  const R = posicaoAtivos(nomes),
    varios = nomes.length > 1;
  const titEl = $('#pos-titulo');
  if (titEl) {
    titEl.textContent = varios
      ? `Posição por cliente nos ${nomes.length} ativos selecionados`
      : `Posição por cliente em ${nomes[0] || '–'}`;
  }
  const subEl = $('#pos-sub');
  if (subEl) subEl.textContent = 'Valor de cada cliente no ativo, quanto ele pesa na carteira do cliente e a diferença para a média da carteira (peso do ativo no patrimônio total da base).';
  const resumoAtivos = $('#tab-resumo-ativos');
  if (resumoAtivos) resumoAtivos.innerHTML = visAtivos(R);

  const maxP = Math.max(...R.linhas.flatMap(l => R.ativos.map((_, i) => l['p' + i])), 0.0001);
  const cel = (v: number, p: number) =>
    v > 0.005 ? `<div class="pos-cel"><b>${esc(brl(v))}</b><small>${esc(pct(p, 2))} da carteira</small></div>` : '<span class="muted">–</span>';
  const difTxt = (d: number) =>
    `<span class="delta-pos ${d >= 0 ? 'mais' : 'menos'}">${d >= 0 ? '▲ +' : '▼ '}${num(d * 100, 2)} p.p.</span>`;

  const cols: any[] = [
    { k: 'nome', rot: 'Cliente', html: (_v: any, l: any) => celUnidade(l.u) },
    { k: 'pl', rot: 'Patrimônio', n: true, fmt: brlCurto }
  ];
  R.ativos.forEach((a, i) =>
    cols.push({
      k: 'v' + i,
      rot: a.nome,
      n: true,
      html: (_v: any, l: any) => cel(l['v' + i], l['p' + i]),
      estilo: (_v: any, l: any) => calor(l['p' + i] / maxP),
      cls: 'heat'
    })
  );
  if (varios) {
    cols.push({
      k: 'total',
      rot: 'Total selecionado',
      n: true,
      cls: 'col-tot',
      html: (_v: any, l: any) => cel(l.total, l.pTotal)
    });
  }
  cols.push({ k: 'dif', rot: 'vs. média da carteira', n: true, html: (v: number) => difTxt(v) });

  const ref = `<tr class="tot-cli"><td>Total dos clientes</td><td class="n">${esc(
    brlCurto(somaLista(R.linhas, l => l.pl))
  )}</td>${R.ativos.map(a => `<td class="n">${esc(brl(a.v))}</td>`).join('')}${
    varios ? `<td class="n">${esc(brl(R.vSel))}</td>` : ''
  }<td></td></tr>
    <tr class="media-cart"><td>Média da carteira <small>(peso no patrimônio total da base)</small></td><td class="n">${esc(
      brlCurto(R.totalBase)
    )}</td>${R.ativos.map(a => `<td class="n">${esc(pct(a.media, 2))}</td>`).join('')}${
    varios ? `<td class="n">${esc(pct(R.mediaSel, 2))}</td>` : ''
  }<td></td></tr>`;

  const tabPosicao = $('#tab-posicao');
  if (tabPosicao) {
    tabPosicao.innerHTML = R.linhas.length
      ? tabela('posicao', cols, R.linhas, { attr: l => attrUnidade(l.u), padrao: { k: varios ? 'total' : 'v0', dir: -1 } }).replace(
          '</tbody>',
          ref + '</tbody>'
        )
      : '<p class="muted">Nenhum cliente tem posição nos ativos selecionados.</p>';
  }
  return R;
}

function fmtPlanilha(ws: any, cab: string[]) {
  const range = XLSX.utils.decode_range(ws['!ref']);
  for (let r = 1; r <= range.e.r; r++)
    cab.forEach((nome, c) => {
      const cel = ws[XLSX.utils.encode_cell({ r, c })];
      if (!cel || typeof cel.v !== 'number') return;
      cel.z = /\(%\)|^%|Média|Peso|Maior|p\.p\./.test(nome) ? '0.00%' : /Clientes|^Nº/.test(nome) ? '0' : '"R$" #,##0.00';
    });
  ws['!cols'] = cab.map(n => ({ wch: Math.max(14, n.length + 2) }));
}

export function exportarPosicao() {
  if (S.ativoModo === 'classe') return exportarClasse();
  const nomes = S.ativoModo === 'varios' ? S.ativosSel : [S.ativo];
  if (!nomes.length) return;
  const R = posicaoAtivos(nomes);
  const resumo = R.ativos.map(a => ({
    Ativo: a.nome,
    Classe: a.classe,
    Subclasse: a.subclasse,
    'Total na base (R$)': a.v,
    'Média da carteira (%)': a.media,
    Clientes: a.nCli,
    'Peso médio de quem tem (%)': a.pesoMedio,
    'Maior peso (%)': a.maior
  }));
  const porCliente = [...R.linhas]
    .sort((a, b) => b.total - a.total)
    .map(l => {
      const r: any = { Cliente: l.nome, Contas: l.contasTxt, 'Patrimônio (R$)': l.pl };
      R.ativos.forEach((a, i) => {
        r[`${a.nome} (R$)`] = l['v' + i];
        r[`${a.nome} (%)`] = l['p' + i];
      });
      if (R.ativos.length > 1) {
        r['Total selecionado (R$)'] = l.total;
        r['Total selecionado (%)'] = l.pTotal;
      }
      r['Média da carteira (%)'] = R.mediaSel;
      r['Diferença para a média (p.p.)'] = l.dif;
      return r;
    });
  const wb = XLSX.utils.book_new();
  for (const [nome, dados] of [
    ['Resumo', resumo],
    ['Por cliente', porCliente]
  ] as [string, any[]][]) {
    const ws = XLSX.utils.json_to_sheet(dados);
    fmtPlanilha(ws, Object.keys(dados[0] || {}));
    XLSX.utils.book_append_sheet(wb, ws, nome);
  }
  XLSX.writeFile(
    wb,
    `Posicao_${nomes.length > 1 ? nomes.length + '_ativos' : nomes[0].replace(/[^\w\-]+/g, '_').slice(0, 30)}_${new Date()
      .toISOString()
      .slice(0, 10)}.xlsx`
  );
  registrar('Posição em ativos baixada (Excel)', nomes.join(', '));
}

// Janela do PDF de posição (A4 paisagem, duas páginas): cabeçalho, estilos e encaixe são os mesmos em todos os modos
function abrirPdfPosicao(o: { arquivo: string; rotulo: string; titulo: string; extra?: string; pag1: string; pag2: string }) {
  const logo = (document.querySelector('.logo') as HTMLImageElement)?.src || IMG_LOGO_PADRAO;
  const hoje = new Date().toLocaleDateString('pt-BR');
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(o.arquivo)}_${hoje.replace(/\//g, '-')}</title>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>${DIAG_REPORT_CSS}
@page { size: A4 landscape; margin: 9mm 11mm; }
* { box-sizing: border-box; }
html, body { margin: 0; background: #fff; color: #0E1726; font-family: "Manrope", "Segoe UI", Arial, sans-serif; font-variant-numeric: tabular-nums lining-nums; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.barra { position: sticky; top: 0; background: #0A1F44; color: #fff; padding: 10px 16px; display: flex; gap: 12px; align-items: center; font-size: 13px; z-index: 5; }
.barra button { background: #fff; color: #0A1F44; border: 0; border-radius: 6px; padding: 7px 14px; font-weight: 700; cursor: pointer; }
.folha { width: 275mm; margin: 0 auto; }
.cab { display: flex; align-items: center; justify-content: space-between; background: #0A1F44; color: #fff; padding: 4mm 6mm; margin: 4mm 0 5mm; }
.cab img { height: 11mm; } .cab .t { text-align: right; } .cab .t b { display: block; font-size: 16px; } .cab .t span { font-size: 10px; letter-spacing: .14em; text-transform: uppercase; opacity: .8; }
.ativos-sel { font-size: 12px; color: #2F3D52; margin-bottom: 4mm; }
#diag { zoom: .9; } #diag tr { break-inside: avoid; } #diag thead { display: table-header-group; }
#diag table.dt small { color: inherit; opacity: .8; }
.pg2 { break-before: page; padding-top: 4mm; }
.pg { break-inside: avoid; }
#diag table.dt tr.total td { background: #0A1F44 !important; color: #fff; font-weight: 800; font-size: 13px; }
#diag table.dt tr.total.media td { background: #DCE7F4 !important; color: #0A1F44; }
.vis-ativos { break-inside: avoid; } .va-linha { break-inside: avoid; }
.rod { font-size: 9px; color: #56657A; border-top: 1px solid #CBD6E3; padding-top: 2mm; margin-top: 5mm; display: flex; justify-content: space-between; }
@media print { .barra { display: none; } }
</style></head><body>
<div class="barra"><span>Na janela de impressão: destino <b>Salvar como PDF</b>, layout <b>Paisagem</b>; em <b>Mais configurações</b>, desmarque <b>Cabeçalhos e rodapés</b> e marque <b>Gráficos de plano de fundo</b>.</span><button onclick="window.print()">Imprimir / Salvar PDF</button></div>
<div class="folha">
  <div class="cab"><img src="${logo}" alt="Propósito Capital"><div class="t"><span>${esc(o.rotulo)}</span><b>${esc(o.titulo)}</b><span>Base de ${hoje}</span></div></div>
  ${o.extra || ''}
  <div id="diag"><section class="pg">${o.pag1}</section>
    <section class="pg pg2">${o.pag2}</section></div>
</div>
<script>
function encaixar() {
  const mm = 96 / 25.4, util = (210 - 18) * mm - 70;
  document.querySelectorAll('.pg').forEach((s, i) => {
    s.style.zoom = '';
    const extra = i === 0 ? document.querySelector('.cab').offsetHeight + 60 : 0;
    const h = s.getBoundingClientRect().height + extra;
    if (h > util && util / h >= 0.55) s.style.zoom = (util / h).toFixed(3);
    s.style.breakInside = h > util && util / h < 0.55 ? 'auto' : '';
  });
}
encaixar();
window.addEventListener('beforeprint', encaixar);
document.fonts && document.fonts.ready.then(encaixar);
<\/script>
</body></html>`;

  const w = window.open('', '_blank');
  if (!w) {
    alert('O navegador bloqueou a janela do relatório. Permita pop-ups para este arquivo e tente de novo.');
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
}

export function pdfPosicao() {
  if (S.ativoModo === 'classe') return pdfClasse();
  const nomes = S.ativoModo === 'varios' ? S.ativosSel : [S.ativo];
  if (!nomes.length) return;
  const R = posicaoAtivos(nomes),
    varios = nomes.length > 1;
  const linhas = [...R.linhas].sort((a, b) => b.total - a.total);
  const difTxt = (d: number) => `${d >= 0 ? '+' : ''}${num(d * 100, 2)} p.p.`;
  const kpis =
    kpiDG(
      varios ? 'Total selecionado na base' : 'Total na base',
      brl(R.vSel),
      `${pct(R.mediaSel, 2)} do patrimônio da base`,
      'main'
    ) +
    kpiDG('Clientes com posição', `${linhas.length} de ${R.nClientes}`, varios ? 'em pelo menos um dos ativos' : '') +
    kpiDG('Média da carteira', pct(R.mediaSel, 2), 'peso no patrimônio total') +
    kpi(
      'Peso médio de quem tem',
      linhas.length ? pct(divPrecisa(somaLista(linhas, l => l.pTotal), linhas.length), 2) : '–',
      linhas.length ? `maior: ${pct(Math.max(...linhas.map(l => l.pTotal)), 2)}` : ''
    );
  const tabResumo = `<div class="box-k bloco-dg">Ativos frente à carteira</div>${visAtivos(R)}`;
  const cols = [
    { rot: 'Cliente', w: '20%', l: true, f: (l: any) => `<span class="nm">${esc(l.nome)}</span>` },
    { rot: 'Patrimônio (R$)', w: 'auto', f: (l: any) => brl(l.pl) }
  ];
  R.ativos.forEach((a, i) =>
    cols.push({
      rot: `${a.nome} (R$ · %)`,
      w: 'auto',
      f: (l: any) => (l['v' + i] > 0.005 ? `${brl(l['v' + i])}<br><small>${pct(l['p' + i], 2)}</small>` : '—')
    })
  );
  if (varios) {
    cols.push({ rot: 'Total (R$ · %)', w: 'auto', f: (l: any) => `<b>${brl(l.total)}</b><br><small>${pct(l.pTotal, 2)}</small>` });
  }
  cols.push({ rot: 'vs. média', w: '9%', f: (l: any) => difTxt(l.dif) });
  const tot = [
    'TOTAL DOS CLIENTES',
    brl(somaLista(linhas, l => l.pl)),
    ...R.ativos.map(a => brl(a.v)),
    ...(varios ? [brl(R.vSel)] : []),
    ''
  ];
  const media = [
    'MÉDIA DA CARTEIRA',
    brl(R.totalBase),
    ...R.ativos.map(a => pct(a.media, 2)),
    ...(varios ? [pct(R.mediaSel, 2)] : []),
    ''
  ];
  const tabCli = tabelaDG(cols, linhas, tot).replace(
    '</tbody>',
    `<tr class="total media">${media.map((v, i) => `<td class="${i ? 'num' : 'l'}">${v}</td>`).join('')}</tr></tbody>`
  );
  const rod = (n: number) =>
    `<div class="rod"><span>Confidencial • Uso interno • Média da carteira = peso do ativo no patrimônio total da base</span><span>Propósito Capital • ${n}/2</span></div>`;

  abrirPdfPosicao({
    arquivo: `Posicao_${varios ? nomes.length + '_ativos' : nomes[0]}`,
    rotulo: 'Posição em ativos',
    titulo: varios ? `${nomes.length} ativos selecionados` : nomes[0],
    extra: varios ? `<div class="ativos-sel"><b>Ativos:</b> ${esc(nomes.join(' • '))}</div>` : '',
    pag1: `<div class="kpis-dg">${kpis}</div>${tabResumo}${rod(1)}`,
    pag2: `<div class="box-k">Posição por cliente <span class="bk-x">valor, % da carteira do cliente e diferença para a média da carteira</span></div>${tabCli}${rod(2)}`
  });
  registrar('Posição em ativos baixada (PDF)', nomes.join(', '));
}

export function exportarSimulacao() {
  const { linhas, info } = simular();
  const dados = linhas
    .sort((a, b) => b.aAlocar - a.aAlocar)
    .map(l => {
      const r: any = {
        Cliente: l.nome,
        Contas: l.contasTxt,
        Patrimônio: l.pl,
        Caixa: l.caixa,
        'Posição atual': l.atual,
        '% atual': l.pAtual
      };
      if (info.existe) {
        r[`% ${info.subclasse}`] = l.pSub;
        r[`% ${info.classe}`] = l.pClasse;
      }
      return Object.assign(r, {
        'Valor alvo': l.valorAlvo,
        'A alocar': l.aAlocar,
        '% depois': l.pDepois,
        Situação: l.situacao
      });
    });
  const ws = XLSX.utils.json_to_sheet(dados);
  const cab = Object.keys(dados[0] || {});
  const range = XLSX.utils.decode_range(ws['!ref']);
  for (let r = 1; r <= range.e.r; r++) {
    cab.forEach((nome, c) => {
      const cel = ws[XLSX.utils.encode_cell({ r, c })];
      if (!cel || typeof cel.v !== 'number') return;
      cel.z = nome.startsWith('%') ? '0.00%' : '"R$" #,##0.00';
    });
  }
  ws['!cols'] = cab.map(n => ({ wch: Math.max(12, n.length + 2) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Alocação');
  const nome = S.ativo.replace(/[^\w\-]+/g, '_').slice(0, 30);
  XLSX.writeFile(wb, `alocacao_${nome}_${num(S.alvo * 100, 1).replace(',', '-')}%pct.xlsx`);
}

/* ---------- Por classe: distribuição, ativos que compõem a classe e posição de cada cliente ----------
   Filtro 'c:<classe>' (Mercado do BTG: Renda Variável, Renda Fixa, Fundos…) ou 'e:<estratégia>' (Pós-fixado, Inflação…). */
const ROTULO_SUB: Record<string, string> = {
  ACAO: 'Ações e ETFs', FII: 'FII / Fiagro', BDR: 'BDR', BANCARIO: 'Bancário', PRIVADO: 'Crédito privado',
  'TITULO PUBLICO': 'Título público', FN: 'Fundos', PP: 'Previdência', COE: 'COE'
};
const rotuloSub = (s?: string) => ROTULO_SUB[s || ''] || s || 'Outros';

export function opcoesClasse() {
  const inv = investimentos();
  const lista = (f: (p: any) => string) => ordenadoDesc(somarPor(inv, f)).filter(([k, v]) => k && Math.abs(v) > 0.005);
  return { classes: lista(p => p.classe || ''), estrategias: lista(p => p.estrategia || '') };
}

export function posicaoClasse(filtro: string) {
  const ehClasse = filtro.startsWith('c:'), nome = filtro.slice(2);
  const ps = investimentos().filter(p => (ehClasse ? p.classe : p.estrategia) === nome);
  const us = unidades('cliente'), totalBase = somar(S.posicoes), v = somar(ps);
  const media = divPrecisa(v, totalBase || 1);
  const grupoDe = (p: any) => (ehClasse ? rotuloSub(p.subclasse) : p.classe || 'Outros');
  const mapa = new Map<string, any>();
  for (const p of ps) {
    const n = p.nomeAtivo || 'Sem nome';
    let a = mapa.get(n);
    if (!a) mapa.set(n, (a = { nome: n, grupo: grupoDe(p), v: 0, porCli: new Map<string, number>() }));
    a.v = somaPrecisa(a.v, valor(p));
    a.porCli.set(p.clienteId, somaPrecisa(a.porCli.get(p.clienteId), valor(p)));
  }
  const ativos = [...mapa.values()]
    .map(a => {
      const pesos = [...a.porCli.entries()].map(([k, x]: any) => ({ nome: us.get(k)?.nome || k, p: divPrecisa(x, us.get(k)?.pl || 1) }));
      const top = pesos.reduce((m, c) => (c.p > m.p ? c : m), { nome: '', p: 0 });
      return { ...a, pClasse: divPrecisa(a.v, v || 1), pBase: divPrecisa(a.v, totalBase || 1), nCli: a.porCli.size, maior: top.p, maiorNome: top.nome };
    })
    .sort((a, b) => b.v - a.v);
  const grupos = ordenadoDesc(somarPor(ps, grupoDe)).map(([g, x]) => ({ nome: g, v: x, p: divPrecisa(x, v || 1) }));
  const linhas = [...us.values()]
    .map(u => {
      const seus = ativos.filter(a => a.porCli.has(u.key)).map(a => ({ nome: a.nome, v: a.porCli.get(u.key) as number })).sort((a, b) => b.v - a.v);
      const total = somaLista(seus, x => x.v), pTotal = divPrecisa(total, u.pl || 1);
      return { key: u.key, u, nome: u.nome, contasTxt: u.contas.join(', '), pl: u.pl, total, pTotal, pClasse: divPrecisa(total, v || 1), nAtivos: seus.length, seus, dif: subPrecisa(pTotal, media) };
    })
    .filter(l => Math.abs(l.total) > 0.005);
  return { nome, ehClasse, v, media, totalBase, ativos, grupos, linhas, nClientes: us.size };
}

const tituloClasse = (R: any) => `${R.ehClasse ? 'Classe' : 'Estratégia'} ${R.nome}`;
const principais = (l: any, n = 3) => l.seus.slice(0, n).map((x: any) => x.nome).join(', ') + (l.seus.length > n ? ` e mais ${l.seus.length - n}` : '');

// Barra 100% com os maiores ativos da classe (os menores somam em "Outros") e a divisão por subclasse
function visClasse(R: any): string {
  const cores = ['#0A1F44', '#1F4E87', '#2E6FB7', '#4A86C5', '#3C4A5E', '#5C6B80', '#7FA6D3', '#8995A8'];
  const top = R.ativos.slice(0, 7), resto = R.ativos.slice(7);
  const fatias = top.map((a: any) => ({ nome: a.nome, v: a.v, p: a.pClasse }));
  if (resto.length) {
    const v = somaLista(resto, (a: any) => a.v);
    fatias.push({ nome: `Outros (${resto.length} ativos)`, v, p: divPrecisa(v, R.v || 1) });
  }
  const pos = fatias.filter((f: any) => f.v > 0);
  const pilha = (t: string, itens: any[]) => `<div class="va-part"><div class="va-k">${esc(t)}</div>
    <div class="va-pilha">${itens.map((f, i) => `<i style="width:${(f.p * 100).toFixed(2)}%;background:${cores[i % cores.length]}" data-tip="${esc(`${f.nome}\n${brl(f.v)} • ${pct(f.p, 1)}`)}">${f.p >= 0.08 ? esc(pct(f.p, 0)) : ''}</i>`).join('')}</div>
    <div class="va-pilha-leg">${itens.map((f, i) => `<span style="--c:${cores[i % cores.length]}">${esc(f.nome)} <b>${esc(pct(f.p, 1))}</b></span>`).join('')}</div></div>`;
  return `<div class="vis-ativos">${R.grupos.length > 1 ? pilha(R.ehClasse ? 'Distribuição por subclasse' : 'Distribuição por classe', R.grupos.filter((g: any) => g.v > 0)) : ''}${pilha(`Ativos que compõem ${R.nome} (${brl(R.v)})`, pos)}</div>`;
}

function renderClasse() {
  const { classes, estrategias } = opcoesClasse();
  const valores = [...classes.map(([k]) => 'c:' + k), ...estrategias.map(([k]) => 'e:' + k)];
  if (!valores.includes(S.classeAtivo)) S.classeAtivo = valores.includes('c:Renda Variável') ? 'c:Renda Variável' : valores[0] || '';
  const sel = $('#sel-classe-ativo') as HTMLSelectElement | null;
  if (sel) {
    const op = (pre: string, [k, v]: [string, number]) => `<option value="${esc(pre + k)}">${esc(k)} — ${esc(brlCurto(v))}</option>`;
    sel.innerHTML = `<optgroup label="Classe">${classes.map(c => op('c:', c)).join('')}</optgroup><optgroup label="Estratégia">${estrategias.map(c => op('e:', c)).join('')}</optgroup>`;
    sel.value = S.classeAtivo;
  }
  const cartaoPos = $('#cartao-posicao');
  if (cartaoPos) cartaoPos.hidden = !S.classeAtivo;
  const kpiAtivo = $('#kpi-ativo'), chips = $('#chips-ativo');
  if (!S.classeAtivo) {
    if (kpiAtivo) kpiAtivo.innerHTML = '';
    if (chips) chips.innerHTML = '';
    return;
  }
  const R = posicaoClasse(S.classeAtivo);
  if (chips) chips.innerHTML = '<span class="chip">Sem saldo em conta e valores a receber</span>';
  const pesoMedio = R.linhas.length ? divPrecisa(somaLista(R.linhas, l => l.pTotal), R.linhas.length) : 0;
  const maior = R.linhas.reduce((m: any, l) => (!m || l.pTotal > m.pTotal ? l : m), null);
  if (kpiAtivo) {
    kpiAtivo.innerHTML = kpi('Total na base', brlCurto(R.v), `${pct(R.media, 2)} do patrimônio da base (média da carteira)`, brl(R.v)) +
      kpi('Clientes com posição', `${R.linhas.length} de ${R.nClientes}`) +
      kpi('Ativos na classe', inteiro(R.ativos.length)) +
      kpi('Peso médio de quem tem', pct(pesoMedio, 2), maior ? `maior: ${pct(maior.pTotal, 2)} · ${maior.nome}` : '');
  }
  const titEl = $('#pos-titulo'), subEl = $('#pos-sub'), resumo = $('#tab-resumo-ativos'), tab = $('#tab-posicao');
  if (titEl) titEl.textContent = `${tituloClasse(R)}: distribuição e posição por cliente`;
  if (subEl) subEl.textContent = 'Como a classe se divide, quais ativos a compõem e quanto cada cliente tem. Clique num ativo para ver quem tem, ou num cliente para abrir o diagnóstico.';
  const colsAtivos: any[] = [
    { k: 'nome', rot: 'Ativo', html: (v: string) => `<button class="btn-link" data-acao="ativo:${esc(v)}">${esc(v)}</button>` },
    { k: 'grupo', rot: R.ehClasse ? 'Subclasse' : 'Classe' },
    { k: 'v', rot: 'Total', n: true, fmt: brl },
    { k: 'pClasse', rot: `% de ${R.nome}`, n: true, fmt: (x: number) => pct(x, 2) },
    { k: 'pBase', rot: '% da base', n: true, fmt: (x: number) => pct(x, 2) },
    { k: 'nCli', rot: 'Clientes', n: true },
    { k: 'maior', rot: 'Maior peso', n: true, html: (x: number, a: any) => `${esc(pct(x, 2))} <small class="muted">${esc(a.maiorNome)}</small>` }
  ];
  if (resumo) resumo.innerHTML = visClasse(R) + `<h3 style="margin:16px 0 8px">Ativos da classe</h3>` + tabela('classe-ativos', colsAtivos, R.ativos, { padrao: { k: 'v', dir: -1 } });
  const maxP = Math.max(...R.linhas.map(l => l.pTotal), 0.0001);
  const difTxt = (d: number) => `<span class="delta-pos ${d >= 0 ? 'mais' : 'menos'}">${d >= 0 ? '▲ +' : '▼ '}${num(d * 100, 2)} p.p.</span>`;
  const cols: any[] = [
    { k: 'nome', rot: 'Cliente', html: (_v: any, l: any) => celUnidade(l.u) },
    { k: 'pl', rot: 'Patrimônio', n: true, fmt: brlCurto },
    { k: 'total', rot: `Em ${R.nome}`, n: true, cls: 'heat', estilo: (_v: any, l: any) => calor(l.pTotal / maxP),
      html: (v: number, l: any) => `<div class="pos-cel"><b>${esc(brl(v))}</b><small>${esc(pct(l.pTotal, 2))} da carteira</small></div>` },
    { k: 'pClasse', rot: '% do total da classe', n: true, fmt: (x: number) => pct(x, 2) },
    { k: 'nAtivos', rot: 'Ativos', n: true },
    { k: 'principais', rot: 'Principais ativos', html: (_v: any, l: any) => `<small>${esc(principais(l))}</small>` },
    { k: 'dif', rot: 'vs. média da carteira', n: true, html: (v: number) => difTxt(v) }
  ];
  const ref = `<tr class="tot-cli"><td>Total dos clientes</td><td class="n">${esc(brlCurto(somaLista(R.linhas, l => l.pl)))}</td><td class="n">${esc(brl(R.v))}</td><td class="n">100,00%</td><td class="n">${R.ativos.length}</td><td></td><td></td></tr>
    <tr class="media-cart"><td>Média da carteira <small>(peso no patrimônio total da base)</small></td><td class="n">${esc(brlCurto(R.totalBase))}</td><td class="n">${esc(pct(R.media, 2))}</td><td></td><td></td><td></td><td></td></tr>`;
  if (tab) {
    tab.innerHTML = R.linhas.length
      ? `<h3 style="margin:16px 0 8px">Posição por cliente</h3>` + tabela('classe-clientes', cols, R.linhas, { attr: l => attrUnidade(l.u), padrao: { k: 'total', dir: -1 } }).replace('</tbody>', ref + '</tbody>')
      : '<p class="muted">Nenhum cliente tem posição nesta classe.</p>';
  }
}

function exportarClasse() {
  if (!S.classeAtivo) return;
  const R = posicaoClasse(S.classeAtivo);
  const ativos = R.ativos.map(a => ({
    Ativo: a.nome, [R.ehClasse ? 'Subclasse' : 'Classe']: a.grupo, 'Total na base (R$)': a.v, 'Da classe (%)': a.pClasse, 'Da base (%)': a.pBase,
    Clientes: a.nCli, 'Maior peso (%)': a.maior, 'Cliente de maior peso': a.maiorNome
  }));
  const porCliente = [...R.linhas].sort((a, b) => b.total - a.total).map(l => ({
    Cliente: l.nome, Contas: l.contasTxt, 'Patrimônio (R$)': l.pl, [`${R.nome} (R$)`]: l.total, [`${R.nome} (%)`]: l.pTotal, 'Do total da classe (%)': l.pClasse,
    'Nº de ativos': l.nAtivos, 'Ativos na classe': l.seus.map((x: any) => x.nome).join(', '), 'Média da carteira (%)': R.media, 'Diferença para a média (p.p.)': l.dif
  }));
  const wb = XLSX.utils.book_new();
  for (const [nome, dados] of [['Ativos da classe', ativos], ['Por cliente', porCliente]] as [string, any[]][]) {
    const ws = XLSX.utils.json_to_sheet(dados);
    fmtPlanilha(ws, Object.keys(dados[0] || {}));
    XLSX.utils.book_append_sheet(wb, ws, nome);
  }
  XLSX.writeFile(wb, `Posicao_${R.nome.replace(/[^\w\-]+/g, '_').slice(0, 30)}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  registrar('Posição por classe baixada (Excel)', tituloClasse(R));
}

function pdfClasse() {
  if (!S.classeAtivo) return;
  const R = posicaoClasse(S.classeAtivo);
  const linhas = [...R.linhas].sort((a, b) => b.total - a.total);
  const pesoMedio = linhas.length ? divPrecisa(somaLista(linhas, l => l.pTotal), linhas.length) : 0;
  const kpis = kpiDG('Total na base', brl(R.v), `${pct(R.media, 2)} do patrimônio da base`, 'main') +
    kpiDG('Clientes com posição', `${linhas.length} de ${R.nClientes}`, '') +
    kpiDG('Ativos na classe', inteiro(R.ativos.length), '') +
    kpiDG('Peso médio de quem tem', pct(pesoMedio, 2), linhas.length ? `maior: ${pct(linhas.reduce((m, l) => Math.max(m, l.pTotal), 0), 2)}` : '');
  const tabAtivos = tabelaDG([
    { rot: 'Ativo', w: '34%', l: true, f: (a: any) => `<span class="nm">${esc(a.nome)}</span>` },
    { rot: R.ehClasse ? 'Subclasse' : 'Classe', w: '16%', l: true, f: (a: any) => esc(a.grupo) },
    { rot: 'Total (R$)', w: '18%', f: (a: any) => brl(a.v) },
    { rot: '% classe', w: '11%', f: (a: any) => pct(a.pClasse, 2) },
    { rot: '% base', w: '11%', f: (a: any) => pct(a.pBase, 2) },
    { rot: 'Clientes', w: '10%', f: (a: any) => String(a.nCli) }
  ], R.ativos, ['TOTAL', '', brl(R.v), '100,00%', pct(R.media, 2), String(linhas.length)]);
  const tabCli = tabelaDG([
    { rot: 'Cliente', w: '22%', l: true, f: (l: any) => `<span class="nm">${esc(l.nome)}</span>` },
    { rot: 'Patrimônio (R$)', w: '14%', f: (l: any) => brl(l.pl) },
    { rot: `Em ${R.nome} (R$ · %)`, w: '16%', f: (l: any) => `<b>${brl(l.total)}</b><br><small>${pct(l.pTotal, 2)}</small>` },
    { rot: '% classe', w: '8%', f: (l: any) => pct(l.pClasse, 2) },
    { rot: 'Principais ativos', w: '31%', l: true, cls: 'ativos', f: (l: any) => esc(principais(l)) },
    { rot: 'vs. média', w: '9%', f: (l: any) => `${l.dif >= 0 ? '+' : ''}${num(l.dif * 100, 2)} p.p.` }
  ], linhas, ['TOTAL DOS CLIENTES', brl(somaLista(linhas, l => l.pl)), brl(R.v), '100,00%', '', '']);
  const rod = (n: number) => `<div class="rod"><span>Confidencial • Uso interno • Média da carteira = peso da classe no patrimônio total da base</span><span>Propósito Capital • ${n}/2</span></div>`;
  abrirPdfPosicao({
    arquivo: `Posicao_${R.nome.replace(/[^\w\-]+/g, '_')}`,
    rotulo: 'Posição por classe',
    titulo: tituloClasse(R),
    pag1: `<div class="kpis-dg">${kpis}</div>${visClasse(R)}<div class="box-k bloco-dg">Ativos da classe</div>${tabAtivos}${rod(1)}`,
    pag2: `<div class="box-k">Posição por cliente <span class="bk-x">valor, % da carteira do cliente e diferença para a média da carteira</span></div>${tabCli}${rod(2)}`
  });
  registrar('Posição por classe baixada (PDF)', tituloClasse(R));
}

export function renderAtivo() {
  const inv = investimentos();
  const total = somar(S.posicoes);
  const porAtivo = new Map<string, any>();
  for (const p of inv) {
    const nomeAtivo = p.nomeAtivo || 'Sem nome';
    let a = porAtivo.get(nomeAtivo);
    if (!a) porAtivo.set(nomeAtivo, (a = { nome: nomeAtivo, classe: p.classe, v: 0, contas: new Set() }));
    a.v = somaPrecisa(a.v, valor(p));
    a.contas.add(p.clienteId);
  }
  const ativos = [...porAtivo.values()];
  if (!S.ativo) S.ativo = ativos.sort((a, b) => b.v - a.v)[0]?.nome || '';
  const classes = ordenadoDesc(somarPor(inv, p => p.classe)).map(([k]) => k);
  // "Saldo em conta" (conta corrente de cada conta) vem em primeiro lugar, como no print de saldos do BTG
  const cx = S.posicoes.filter(p => p.caixa);
  const saldo = cx.length ? { nome: SALDO_CONTA, classe: 'Caixa', v: somar(cx), contas: new Set(cx.map(p => p.clienteId)) } : null;
  const existeNaLista = porAtivo.has(S.ativo) || (!!saldo && S.ativo === SALDO_CONTA);

  const selAtivo = $('#sel-ativo') as HTMLSelectElement | null;
  if (selAtivo) {
    selAtivo.innerHTML =
      (existeNaLista ? '' : `<option value="${esc(S.ativo)}">${esc(S.ativo)} (ativo novo)</option>`) +
      (saldo ? `<optgroup label="Caixa"><option value="${SALDO_CONTA}">${SALDO_CONTA} — ${esc(brlCurto(saldo.v))} · ${saldo.contas.size} cliente(s)</option></optgroup>` : '') +
      classes
        .map(
          cl =>
            `<optgroup label="${esc(cl)}">` +
            ativos
              .filter(a => a.classe === cl)
              .sort((a, b) => b.v - a.v)
              .map(
                a => `<option value="${esc(a.nome)}">${esc(a.nome)} — ${esc(brlCurto(a.v))} · ${a.contas.size} cliente(s)</option>`
              )
              .join('') +
            '</optgroup>'
        )
        .join('');
    selAtivo.value = S.ativo;
  }

  const varios = S.ativoModo === 'varios', porClasse = S.ativoModo === 'classe';
  document.querySelectorAll('#seg-modo-ativo button').forEach(b =>
    b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.v === S.ativoModo))
  );

  const campoUm = $('#campo-um-ativo'),
    campoNovo = $('#campo-novo-ativo'),
    campoVar = $('#campo-varios'),
    cartaoSim = $('#cartao-sim-ativo');
  if (campoUm) campoUm.hidden = varios || porClasse;
  if (campoNovo) campoNovo.hidden = varios || porClasse;
  if (campoVar) campoVar.hidden = !varios;
  const campoClasse = $('#campo-classe');
  if (campoClasse) campoClasse.hidden = !porClasse;
  const soSaldo = !varios && !porClasse && S.ativo === SALDO_CONTA && !!saldo;
  if (cartaoSim) cartaoSim.hidden = varios || porClasse || soSaldo;

  if (porClasse) {
    renderClasse();
    return;
  }

  if (soSaldo) {
    // Saldo em conta no modo "um ativo": só a posição por cliente (o simulador de % alvo não se aplica ao caixa)
    const chipsAtivo = $('#chips-ativo');
    if (chipsAtivo) chipsAtivo.innerHTML = '<span class="chip">Classe <b>Caixa</b></span><span class="chip">Conta corrente de cada conta, na data da planilha</span>';
    const R = renderPosicao([SALDO_CONTA]), a = R.ativos[0];
    const cartaoPos = $('#cartao-posicao');
    if (cartaoPos) cartaoPos.hidden = false;
    const kpiAtivo = $('#kpi-ativo');
    if (kpiAtivo) kpiAtivo.innerHTML = kpi('Total na base', brlCurto(a.v), `${pct(a.media, 2)} do patrimônio da base`, brl(a.v)) +
      kpi('Clientes com posição', `${a.nCli} de ${R.nClientes}`) + kpi('Peso médio (quem tem)', pct(a.pesoMedio, 2)) + kpi('Maior peso', pct(a.maior, 2), a.maiorNome);
    return;
  }

  if (varios) {
    if (saldo) porAtivo.set(SALDO_CONTA, saldo);
    const ativos = [...porAtivo.values()];
    S.ativosSel = S.ativosSel.filter(n => porAtivo.has(n));
    if (!S.ativosSel.length && porAtivo.has(S.ativo)) S.ativosSel = [S.ativo];
    const chipsSel = $('#chips-sel');
    if (chipsSel) {
      chipsSel.innerHTML = S.ativosSel
        .map(
          n =>
            `<span class="chip-sel">${esc(n)}<button type="button" data-tirar-ativo="${esc(
              n
            )}" title="Tirar ${esc(n)}" aria-label="Tirar ${esc(n)}">×</button></span>`
        )
        .join('');
    }
    const listaAtivos = $('#lista-ativos');
    if (listaAtivos) {
      listaAtivos.innerHTML = ativos
        .filter(a => !S.ativosSel.includes(a.nome))
        .sort((a, b) => Number(b.nome === SALDO_CONTA) - Number(a.nome === SALDO_CONTA) || b.v - a.v)
        .map(a => `<option value="${esc(a.nome)}">${esc(a.classe)} · ${esc(brlCurto(a.v))}</option>`)
        .join('');
    }
    const chipsAtivo = $('#chips-ativo');
    if (chipsAtivo) chipsAtivo.innerHTML = S.ativosSel.length ? '' : '<span class="chip">Digite no campo acima para escolher os ativos.</span>';
    const R = S.ativosSel.length ? renderPosicao(S.ativosSel) : null;
    const cartaoPos = $('#cartao-posicao');
    if (cartaoPos) cartaoPos.hidden = !R;
    const kpiAtivo = $('#kpi-ativo');
    if (kpiAtivo) {
      kpiAtivo.innerHTML = R
        ? kpi(
            'Total selecionado na base',
            brlCurto(R.vSel),
            `${pct(R.mediaSel, 2)} do patrimônio da base (média da carteira)`,
            brl(R.vSel)
          ) +
          kpi('Clientes com posição', `${R.linhas.length} de ${R.nClientes}`, 'em pelo menos um dos ativos') +
          kpi('Ativos selecionados', inteiro(S.ativosSel.length)) +
          kpi(
            'Peso médio de quem tem',
            R.linhas.length ? pct(divPrecisa(somaLista(R.linhas, l => l.pTotal), R.linhas.length), 2) : '–',
            R.linhas.length ? `maior: ${pct(Math.max(...R.linhas.map(l => l.pTotal)), 2)}` : ''
          )
        : '';
    }
    return;
  }

  const { linhas, info, posAtual, contas } = simular();
  const chipsAtivo = $('#chips-ativo');
  if (chipsAtivo) {
    chipsAtivo.innerHTML = info.existe
      ? `<span class="chip">Classe <b>${esc(info.classe)}</b></span><span class="chip">Subclasse <b>${esc(
          info.subclasse
        )}</b></span><span class="chip">Estratégia <b>${esc(info.estrategia)}</b></span>`
      : `<span class="chip"><b>Ativo novo</b>: nenhum cliente tem posição. A alocação é calculada a partir do zero.</span>`;
  }

  const vTot = somaLista([...posAtual.values()]);
  const pesos = [...posAtual.entries()].map(([c, v]) => divPrecisa(v, contas.get(c)?.pl || 1));
  const kpiAtivo = $('#kpi-ativo');
  if (kpiAtivo) {
    kpiAtivo.innerHTML =
      kpi('Total na base', brlCurto(vTot), `${pct(divPrecisa(vTot, total || 1), 2)} do patrimônio da base`, brl(vTot)) +
      kpi('Clientes com posição', `${posAtual.size} de ${contas.size}`) +
      kpi('Peso médio (quem tem)', pesos.length ? pct(divPrecisa(somaLista(pesos), pesos.length), 2) : '–') +
      kpi('Maior peso', pesos.length ? pct(Math.max(...pesos), 2) : '–');
  }

  const aAlocar = somaLista(linhas, l => l.aAlocar);
  const semCaixa = linhas.filter(l => l.sitTipo === 'alerta');
  const kpiSim = $('#kpi-sim');
  if (kpiSim) {
    kpiSim.innerHTML =
      kpi('Total a alocar', brlCurto(aAlocar), '', brl(aAlocar)) +
      kpi('Clientes que recebem', inteiro(linhas.filter(l => l.aAlocar > 0).length), `de ${linhas.length} no filtro`) +
      kpi(
        'Com caixa insuficiente',
        inteiro(semCaixa.length),
        semCaixa.length ? `faltam ${brlCurto(somaLista(semCaixa, l => subPrecisa(l.aAlocar, l.caixa)))} de caixa` : ''
      );
  }

  const maxAtivo = Math.max(S.alvo, ...linhas.map(l => Math.max(l.pAtual, l.pDepois))) * 1.1 || 1;
  const maxSub = Math.max(...linhas.map(l => l.pSub), 0.0001),
    maxCla = Math.max(...linhas.map(l => l.pClasse), 0.0001);
  const cols: any[] = [
    { k: 'nome', rot: 'Cliente', html: (_v: any, l: any) => celUnidade(l.u) },
    { k: 'pl', rot: 'Patrimônio', n: true, fmt: brlCurto },
    { k: 'pAtual', rot: `% em ${S.ativo}`, n: true, html: (v: number) => miniBarra(v, maxAtivo, S.alvo) }
  ];
  if (info.existe) {
    if (info.subclasse !== info.classe) {
      cols.push({
        k: 'pSub',
        rot: `% em ${info.subclasse}`,
        n: true,
        fmt: (v: number) => (v > 0 ? pct(v) : '–'),
        estilo: (v: number) => calor(v / maxSub),
        cls: 'heat'
      });
    }
    cols.push({
      k: 'pClasse',
      rot: `% em ${info.classe}`,
      n: true,
      fmt: (v: number) => (v > 0 ? pct(v) : '–'),
      estilo: (v: number) => calor(v / maxCla),
      cls: 'heat'
    });
  }
  cols.push(
    {
      k: 'caixa',
      rot: 'Caixa',
      n: true,
      html: (v: number, l: any) => `${esc(brlCurto(v))} <small class="muted">${esc(pct(l.pCaixa))}</small>`
    },
    {
      k: 'aAlocar',
      rot: 'A alocar',
      n: true,
      html: (v: number) => (v > 0 ? `<b>${esc(brl(v))}</b>` : '<span class="muted">–</span>')
    },
    { k: 'pDepois', rot: '% depois', n: true, fmt: (v: number) => pct(v, 2) },
    { k: 'situacao', rot: 'Situação', html: (v: string, l: any) => `<span class="pill ${l.sitTipo}">${esc(v)}</span>` }
  );
  const tabSim = $('#tab-sim');
  if (tabSim) {
    tabSim.innerHTML = tabela('sim', cols, linhas, { attr: l => attrUnidade(l.u), padrao: { k: 'pAtual', dir: -1 } });
  }

  const cartaoPos = $('#cartao-posicao');
  if (cartaoPos) cartaoPos.hidden = !info.existe;
  if (info.existe) renderPosicao([S.ativo]);
}
