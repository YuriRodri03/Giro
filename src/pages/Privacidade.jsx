import { Link } from 'react-router-dom';
import {
  DATA_ATUALIZACAO_LEGAL,
  DOCUMENTO_LEGAL,
  EMAIL_SUPORTE,
  RESPONSAVEL_LEGAL,
  VERSAO_TERMOS,
  WHATSAPP_SUPORTE,
} from '../config/legal';

export default function Privacidade() {
  const whatsappLimpo = WHATSAPP_SUPORTE.replace(/\D/g, '');

  return (
    <div className="min-h-dvh bg-gray-50 py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white p-6 sm:p-12 rounded-3xl shadow-sm border border-gray-100">
        <div className="mb-8 border-b border-gray-100 pb-8">
          <Link to="/" className="text-blue-600 hover:text-blue-700 font-bold flex items-center gap-2 mb-6">
            ← Voltar para o Início
          </Link>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mb-2">Política de Privacidade</h1>
          <p className="text-sm text-gray-500 font-medium">
            Última atualização: {DATA_ATUALIZACAO_LEGAL} · Versão {VERSAO_TERMOS}
          </p>
          {(RESPONSAVEL_LEGAL || DOCUMENTO_LEGAL) && (
            <p className="text-xs text-gray-500 mt-2 font-medium">
              Controlador dos dados de acesso:{' '}
              <strong className="text-gray-700">
                {[RESPONSAVEL_LEGAL, DOCUMENTO_LEGAL].filter(Boolean).join(' — ')}
              </strong>
            </p>
          )}
        </div>

        <div className="space-y-8 text-gray-600 text-sm sm:text-base leading-relaxed">
          <section>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-3">
              1. Quais dados coletamos e onde eles ficam armazenados
            </h2>
            <p className="mb-3">
              O <strong>GIRO</strong> adota uma arquitetura de privacidade em que os dados do seu negócio permanecem sob
              o seu controle. Para total transparência em conformidade com a{' '}
              <strong>LGPD (Lei nº 13.709/2018)</strong>, separamos exatamente o que fica em cada ambiente:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>No servidor de controle de acesso do GIRO:</strong> armazenamos exclusivamente o seu endereço de
                e-mail Google, o nome do plano, o status da assinatura, a data de validade do acesso e o registro de
                data/versão de aceite dos Termos de Serviço. <strong>Não armazenamos senhas</strong> nem dados de cartão
                de crédito.
              </li>
              <li>
                <strong>No seu próprio Google Drive:</strong> todos os dados operacionais da sua loja (produtos,
                estoque, vendas, despesas, cadastro de clientes e parcelas) são salvos exclusivamente na planilha criada
                pelo GIRO dentro da sua conta Google.
              </li>
              <li>
                <strong>No navegador do seu dispositivo (localStorage):</strong> salvamos preferências locais de uso
                (como nome da loja, identificador da planilha e chave PIX opcional para gerar carnês) para agilizar sua
                navegação.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-3">
              2. Permissões do Google Drive e Planilhas
            </h2>
            <p>
              Durante o login com Google OAuth, solicitamos apenas os escopos <code>drive.file</code> e{' '}
              <code>spreadsheets</code> com a finalidade estrita de{' '}
              <strong>
                localizar, criar e atualizar a planilha que funciona como banco de dados da sua loja na sua própria
                conta do Google Drive
              </strong>
              . O GIRO <strong>não</strong> tem permissão para listar, ler, alterar ou excluir fotos, PDFs, e-mails ou
              outros arquivos do seu Google Drive que não tenham sido criados pela própria aplicação.
            </p>
          </section>

          <section>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-3">
              3. Conformidade com a Política de Uso Limitado do Google (Limited Use)
            </h2>
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-blue-950 text-sm leading-relaxed">
              O uso e a transferência pelo <strong>GIRO</strong> para qualquer outro aplicativo das informações
              recebidas das APIs do Google seguem rigorosamente a{' '}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-700 underline font-bold"
              >
                Política de Dados do Usuário dos Serviços de API do Google (Google API Services User Data Policy)
              </a>
              , incluindo os requisitos de <strong>Uso Limitado (Limited Use)</strong>. Não vendemos, não alugamos, não
              compartilhamos com terceiros para fins publicitários e não utilizamos dados obtidos via Google Workspace
              para treinar modelos generalistas de inteligência artificial ou aprendizado de máquina.
            </div>
          </section>

          <section>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-3">
              4. Dados pessoais de clientes cadastrados pelo lojista (Papel na LGPD)
            </h2>
            <p>
              Quando o lojista registra dados de seus próprios consumidores (como nome, CPF, telefone, endereço ou
              parcelas de crediário), esses dados trafegam diretamente entre o navegador do lojista e a planilha do
              Google Drive do próprio lojista, sem armazenamento nos servidores do GIRO. Nesse contexto,{' '}
              <strong>o lojista é o único Controlador desses dados pessoais</strong> perante a LGPD, cabendo a ele
              atender eventuais solicitações de seus consumidores.
            </p>
          </section>

          <section>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-3">
              5. Seus direitos (Art. 18 da LGPD) e Exclusão de Dados
            </h2>
            <p className="mb-3">
              A qualquer momento, você pode exercer seus direitos de confirmação de tratamento, acesso, correção,
              portabilidade ou eliminação dos seus dados:
            </p>
            <ul className="list-disc pl-5 space-y-2 mb-4">
              <li>
                <strong>Dados da loja:</strong> você pode exportar ou apagar permanentemente a planilha &ldquo;Base de
                Dados&rdquo; diretamente no seu Google Drive.
              </li>
              <li>
                <strong>Revogação de acesso Google:</strong> você pode desconectar o GIRO da sua conta Google a qualquer
                momento em{' '}
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline font-semibold"
                >
                  myaccount.google.com/permissions
                </a>
                .
              </li>
              <li>
                <strong>Exclusão da conta no servidor do GIRO:</strong> solicite pelos canais abaixo que removeremos seu
                e-mail e registro de assinatura da nossa base em até <strong>15 (quinze) dias</strong>, ressalvadas as
                hipóteses legais de guarda obrigatória.
              </li>
            </ul>

            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-sm space-y-1">
              <p className="font-bold text-gray-900">Canal do Encarregado / Privacidade (LGPD):</p>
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
                <p>Entre em contato através dos canais oficiais divulgados na página inicial do GIRO.</p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}