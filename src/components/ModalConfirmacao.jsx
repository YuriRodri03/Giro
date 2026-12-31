// src/components/ModalConfirmacao.jsx
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';

const VARIANTES = {
  perigo: {
    iconeBg: 'bg-red-100 text-red-600',
    botaoBg: 'bg-red-600 hover:bg-red-700',
    Icone: AlertTriangle,
  },
  aviso: {
    iconeBg: 'bg-amber-100 text-amber-600',
    botaoBg: 'bg-amber-600 hover:bg-amber-700',
    Icone: AlertTriangle,
  },
  sucesso: {
    iconeBg: 'bg-emerald-100 text-emerald-600',
    botaoBg: 'bg-emerald-600 hover:bg-emerald-700',
    Icone: CheckCircle2,
  },
  primario: {
    iconeBg: 'bg-blue-100 text-blue-600',
    botaoBg: 'bg-blue-600 hover:bg-blue-700',
    Icone: Info,
  },
};

export default function ModalConfirmacao({
  aberto,
  titulo = 'Confirmar ação',
  mensagem = '',
  textoConfirmar = 'Confirmar',
  textoCancelar = 'Cancelar',
  variante = 'perigo',
  carregando = false,
  onConfirmar,
  onCancelar,
}) {
  useEscapeKey(aberto && !carregando, onCancelar);

  if (!aberto) return null;

  const estilo = VARIANTES[variante] || VARIANTES.perigo;
  const Icone = estilo.Icone;

  return (
    <div
      className="fixed inset-0 bg-gray-900/75 backdrop-blur-sm flex items-center justify-center z-[70] p-4"
      onClick={() => {
        if (!carregando) onCancelar?.();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-confirmacao-titulo"
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-gray-100 overflow-hidden animate-fade-in-down"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 flex items-start gap-4">
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${estilo.iconeBg}`}>
            <Icone className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 id="modal-confirmacao-titulo" className="text-lg font-extrabold text-gray-900 leading-snug">
              {titulo}
            </h3>
            <p className="text-sm text-gray-600 font-medium mt-1.5 leading-relaxed whitespace-pre-line">
              {mensagem}
            </p>
          </div>
          <button
            type="button"
            disabled={carregando}
            onClick={onCancelar}
            aria-label="Fechar"
            className="text-gray-400 hover:text-gray-600 p-1 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex flex-col-reverse sm:flex-row justify-end gap-2.5">
          <button
            type="button"
            disabled={carregando}
            onClick={onCancelar}
            className="w-full sm:w-auto px-5 py-2.5 bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 font-bold text-sm rounded-xl transition-colors cursor-pointer disabled:opacity-50"
          >
            {textoCancelar}
          </button>
          <button
            type="button"
            disabled={carregando}
            onClick={onConfirmar}
            className={`w-full sm:w-auto px-5 py-2.5 text-white font-bold text-sm rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${estilo.botaoBg}`}
          >
            {carregando ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Processando...
              </>
            ) : (
              textoConfirmar
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
