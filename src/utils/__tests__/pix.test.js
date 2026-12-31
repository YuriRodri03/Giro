import { describe, it, expect } from 'vitest';
import { calcularCRC16, normalizarChavePix, gerarPayloadPix } from '../pix';
import { ehLinhaCabecalho } from '../../services/googleSheets';

describe('pix e googleSheets', () => {
  it('normaliza chaves PIX de CPF e CNPJ removendo pontuação e mantendo e-mail/telefone', () => {
    expect(normalizarChavePix('123.456.789-01')).toBe('12345678901');
    expect(normalizarChavePix('12.345.678/0001-99')).toBe('12345678000199');
    expect(normalizarChavePix(' loja@exemplo.com ')).toBe('loja@exemplo.com');
    expect(normalizarChavePix('+5585999998888')).toBe('+5585999998888');
  });

  it('gera payload PIX EMV válido com cidade configurável e CRC16 consistente', () => {
    const payload = gerarPayloadPix('loja@exemplo.com', 125.5, 'Loja São José!', 'São Paulo');
    expect(payload).toContain('br.gov.bcb.pix');
    expect(payload).toContain('5406125.50');
    expect(payload).toContain('5913LOJA SAO JOSE');
    expect(payload).toContain('6009SAO PAULO');

    const semCrc = payload.slice(0, -4);
    const crc = payload.slice(-4);
    expect(crc).toBe(calcularCRC16(semCrc));
  });

  it('retorna string vazia quando chave PIX está ausente', () => {
    expect(gerarPayloadPix('', 50, 'Minha Loja')).toBe('');
  });

  it('identifica linhas de cabeçalho e vazias na planilha', () => {
    expect(ehLinhaCabecalho(['ID', 'Data', 'Produto'])).toBe(true);
    expect(ehLinhaCabecalho(['id', 'Data'])).toBe(true);
    expect(ehLinhaCabecalho([])).toBe(true);
    expect(ehLinhaCabecalho(['1712345678901', '10/05/2026', 'Caderno'])).toBe(false);
  });
});
