import { Link } from 'react-router-dom';
import {
  DATA_ATUALIZACAO_LEGAL,
  DOCUMENTO_LEGAL,
  EMAIL_SUPORTE,
  PRAZO_LIBERACAO_PAGAMENTO,
  RESPONSAVEL_LEGAL,
  VERSAO_TERMOS,
  WHATSAPP_SUPORTE,
} from '../config/legal';

export default function Termos() {
  const whatsappLimpo = WHATSAPP_SUPORTE.replace(/\D/g, '');

  return (
    <div className="min-h-dvh bg-gray-50 py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white p-6 sm:p-12 rounded-3xl shadow-sm border border-gray-100">
        <div className="mb-8 border-b border-gray-100 pb-8">
          <Link to="/" className="text-blue-600 hover:text-blue-700 font-bold flex items-center gap-2 mb-6">
            ← Voltar para o Início
          </Link>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mb-2">Termos de Serviço</h1>
          <p className="text-sm text-gray-500 font-medium">
            Última atualização: {DATA_ATUALIZACAO_LEGAL} · Versão {VERSAO_TERMOS}
          </p>
          {(RESPONSAVEL_LEGAL || DOCUMENTO_LEGAL) && (
            <p className="text-xs text-gray-500 mt-2 font-medium">
              Responsável pela plataforma:{' '}
              <strong className="text-gray-700">
                {[RESPONSAVEL_LEGAL, DOCUMENTO_LEGAL].filter(Boolean).join(' — ')}
              </strong>
            </p>
          )}
        </div>

        <div className="space-y-8 text-gray-600 text-sm sm:text-base leading-relaxed">
          <section>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-3">1. Aceitação dos Termos</h2>
            <p>
              Ao acessar, criar conta ou utilizar o sistema <strong>GIRO</strong> (&ldquo;Plataforma&rdquo;), você
              declara ter lido, compreendido e concordado integralmente com estes Termos de Serviço e com a nossa{' '}
              <Link to="/privacidade" className="text-blue-600 hover:underline font-semibold">
                Política de Privacidade
              </Link>
              . Caso não concorde com qualquer cláusula, interrompa imediatamente o uso do sistema.
            </p>
          </section>

          <section>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-3">
              2. Natureza do Serviço — O que o GIRO é e o que NÃO é
            </h2>
            <p className="mb-3">
              O <strong>GIRO</strong> é um software web de <strong>controle gerencial e comercial interno</strong>{' '}
              voltado a pequenos lojistas (controle de vendas, estoque, despesas, cadastro de clientes e parcelas). Os
              dados operacionais da loja são gravados diretamente em uma planilha no <strong>Google Drive</strong> do
              próprio usuário.
            </p>
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-amber-950 text-sm space-y-1.5">
              <p className="font-bold">Esclarecimentos importantes:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  O GIRO <strong>não emite documentos fiscais</strong> (como NF-e, NFC-e, NFS-e, SAT ou Cupom Fiscal) e
                  não substitui obrigações fiscais ou assessoria contábil.
                </li>
                <li>
                  O GIRO <strong>não é instituição financeira</strong>, banco ou intermediador de pagamentos, e{' '}
                  <strong>não emite boletos bancários registrados</strong>. O recurso de carnê gera apenas um controle
                  interno com QR Code PIX apontando diretamente para a chave PIX informada pelo próprio lojista.
                </li>
              </ul>
            </div>
          </section>

          <section>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-3">
              3. Teste Grátis, Planos, Cancelamento e Reembolso (CDC)
            </h2>
            <ul className="list-disc pl-5 space-y-2.5">
              <li>
                <strong>Teste gratuito de 30 dias:</strong> Novos cadastros recebem 30 (trinta) dias corridos de acesso
                gratuito para avaliação, sem exigência de cartão de crédito e sem cobrança automática ao final do prazo.
              </li>
              <li>
                <strong>Contratação pré-paga sem surpresas:</strong> Os planos pagos (Mensal, Trimestral ou Anual) são
                contratados de forma antecipada por meio de intermediador de pagamento terceirizado (InfinitePay),{' '}
                <strong>sem renovação automática surpresa</strong>. Após a confirmação do pagamento, o acesso é liberado
                em {PRAZO_LIBERACAO_PAGAMENTO}.
              </li>
              <li>
                <strong>Direito de Arrependimento (Art. 49 do CDC):</strong> Em conformidade com o Código de Defesa do
                Consumidor (Lei nº 8.078/1990), garantimos o <strong>reembolso integral</strong> em caso de desistência
                solicitada em até <strong>7 (sete) dias corridos</strong> contados da data do pagamento inicial do plano,
                bastando acionar nossos canais oficiais de atendimento.
              </li>
              <li>
                <strong>Cancelamento após 7 dias:</strong> Você pode deixar de renovar a qualquer momento. Após o prazo
                legal de 7 dias, não há reembolso proporcional do período já contratado, permanecendo o sistema ativo até
                o término da vigência paga. Em caso de não renovação, o acesso ao painel é suspenso, mas{' '}
                <strong>suas planilhas no Google Drive continuam 100% suas e intactas</strong>.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-3">
              4. Responsabilidade pelos Dados de Clientes e Cobranças (LGPD e CDC)
            </h2>
            <p className="mb-2">
              Ao cadastrar informações de terceiros (tais como nome, CPF, telefone, endereço, data de nascimento e
              parcelas de crediário) na planilha vinculada à sua conta Google, <strong>você (lojista) atua como o único
              Controlador desses dados pessoais</strong> nos termos da Lei Geral de Proteção de Dados (Lei nº
              13.709/2018 — LGPD).
            </p>
            <p>
              Você declara possuir base legal adequada para o tratamento desses dados e assume integral responsabilidade
              pelo envio de mensagens de cobrança via WhatsApp, comprometendo-se a respeitar rigorosamente os artigos 42
              e 71 do Código de Defesa do Consumidor (vedada qualquer forma de ameaça, constrangimento ou exposição
              indevida do consumidor).
            </p>
          </section>

          <section>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-3">
              5. Disponibilidade, Backups e Limitação de Responsabilidade
            </h2>
            <p className="mb-2">
              Empregamos boas práticas técnicas para manter a Plataforma disponível e segura, porém não garantimos
              funcionamento ininterrupto ou livre de falhas decorrentes de serviços de terceiros (como Google Drive,
              Google Sheets, provedores de hospedagem, internet ou meios de pagamento).
            </p>
            <p>
              Como os registros comerciais residem exclusivamente no Google Drive do usuário, é responsabilidade do
              usuário manter sua conta Google protegida e realizar cópias de segurança periódicas de sua planilha. Na
              máxima extensão permitida pela legislação brasileira, não nos responsabilizamos por perdas de dados
              causadas por exclusão acidental no Drive, erros de digitação, falhas de estoque, inadimplência de clientes
              finais ou compartilhamento indevido de credenciais da conta Google.
            </p>
          </section>

          <section>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-3">
              6. Propriedade Intelectual e Uso Indevido
            </h2>
            <p>
              O código-fonte, layout, fluxos e demais elementos da Plataforma pertencem ao titular do GIRO. É vedado
              copiar, revender sem autorização, realizar engenharia reversa ou utilizar o sistema para atividades
              ilícitas, fraudes ou comercialização de produtos proibidos por lei, sujeitando o infrator à suspensão
              imediata do acesso.
            </p>
          </section>

          <section>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-3">7. Contato, Alterações e Legislação</h2>
            <p className="mb-3">
              Estes Termos podem ser atualizados periodicamente para refletir melhorias no serviço ou adequações legais,
              com indicação da nova data e versão no topo desta página. Estes Termos são regidos pelas leis da República
              Federativa do Brasil.
            </p>
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-sm space-y-1">
              <p className="font-bold text-gray-900">Canais de atendimento, suporte e reembolso:</p>
              {EMAIL_SUPORTE && (
                <p>
                  E-mail:{' '}
                  <a href={`mailto:${EMAIL_SUPORTE}`} className="text-blue-600 hover:underline font-semibold">
                    {EMAIL_SUPORTE}
                  </a>
                </p>
              )}
              {whatsappLimpo && (
                <p>
                  WhatsApp:{' '}
                  <a
                    href={`https://wa.me/${whatsappLimpo}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline font-semibold"
                  >
                    Atendimento oficial via WhatsApp
                  </a>
                </p>
              )}
              {!EMAIL_SUPORTE && !whatsappLimpo && (
                <p>Utilize os canais oficiais de atendimento divulgados na página inicial do GIRO.</p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}