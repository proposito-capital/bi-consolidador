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
