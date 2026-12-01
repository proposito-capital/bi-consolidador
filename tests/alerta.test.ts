import { describe, it, expect } from 'vitest';
import { ehAtivoAlerta } from '../src/components/views/alerta';

describe('Ativos em alerta (Apex, APX, Carbyne, Contea, Moma)', () => {
  it('pega fundos pelo nome do produto', () => {
    expect(ehAtivoAlerta({ produto: 'CONTEA POTENZA FIC FIDC' })).toBe(true);
    expect(ehAtivoAlerta({ produto: 'BRM Carbyne Crédito Estruturado FIC FIDC' })).toBe(true);
    expect(ehAtivoAlerta({ produto: 'APEX MERCADOS REGIONAIS FIC FIP MULT RES' })).toBe(true);
  });
  it('pega CRI pelo emissor e ticker limpo pelo código', () => {
    expect(ehAtivoAlerta({ ativo: 'CRI-26G0000000', produto: 'CRI', emissor: 'MOMA RESIDENCE' })).toBe(true);
    expect(ehAtivoAlerta({ ativo: 'APXR11', produto: 'APXR11' })).toBe(true);
  });
  it('não pega código de renda fixa com hífen que contém as letras por acaso', () => {
    expect(ehAtivoAlerta({ ativo: 'CDB-CDB005RAPXR', produto: 'CDB', emissor: 'BANCO BTG PACTUAL S A' })).toBe(false);
    expect(ehAtivoAlerta({ produto: 'BTG Tesouro Selic FIRFRefDI' })).toBe(false);
  });
  it('resgate em trânsito e saldo em conta não contam como exposição', () => {
    expect(ehAtivoAlerta({ produto: 'RESGATE DE COTAS NO FUNDO CONTEA POTENZA FIC FIDC', receber: true })).toBe(false);
  });
});

import { S } from '../src/domain/state';
import { contasAlerta } from '../src/components/views/alerta';
describe('Filtro de PL da conta', () => {
  it('só entram contas com PL acima do mínimo', () => {
    S.campoValor = 'bruto';
    S.posicoes = [
      { conta: '1', nome: 'A', produto: 'CONTEA POTENZA FIC FIDC', bruto: 50000, liquido: 50000 },
      { conta: '1', nome: 'A', produto: 'CDB', bruto: 150000, liquido: 150000 },
      { conta: '2', nome: 'B', produto: 'CDB', bruto: 80000, liquido: 80000 },
    ] as any;
    S.alerta.plMin = 0;
    expect(contasAlerta().length).toBe(2);
    S.alerta.plMin = 100000;
    const cs = contasAlerta();
    expect(cs.map(c => c.conta)).toEqual(['1']);
    expect(cs[0].pExp).toBeCloseTo(0.25, 6);
    S.alerta.plMin = 0;
  });
});
