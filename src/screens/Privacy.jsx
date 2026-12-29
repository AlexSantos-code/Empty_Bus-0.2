import Icon from '../components/Icon.jsx';
import { useAuth } from '../lib/AuthContext.jsx';

const CONTACT = 'etealexsantos@outlook.com'; // e-mail público de propósito (o mesmo de "Reportar um problema")
export const PRIVACY_UPDATED = '26/12/2026';

/** Política de Privacidade (#privacidade): aberta também para quem ainda não entrou. */
export default function Privacy() {
  const { user } = useAuth();
  return (
    <main id="screen-privacidade" className="app-container cf">
      <header className="cf-hd">
        <a className="cf-hb l" href={user ? '#config' : '#login'} aria-label="Voltar"><Icon id="back" /></a>
        <h1>Política de Privacidade</h1>
      </header>
      <section className="cf-sheet cf-doc">
        <p className="cf-credit">Atualizada em {PRIVACY_UPDATED}. O Empty-Bus é um protótipo: este texto descreve o que ele faz hoje com os seus dados, de acordo com a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).</p>

        <h2 className="cf-s">1. Quem é o responsável</h2>
        <p>O Empty-Bus é um projeto independente, sem ligação com o Grande Recife Consórcio de Transporte Metropolitano. Dúvidas e pedidos sobre dados pessoais: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>

        <h2 className="cf-s">2. Quais dados são guardados</h2>
        <ul>
          <li><b>Conta:</b> nome, e-mail e senha. A senha fica só no provedor de autenticação, de forma irreversível (hash); nem o projeto consegue ler.</li>
          <li><b>Foto de perfil</b> (opcional): um arquivo privado, visível só para você.</li>
          <li><b>Favoritos:</b> as linhas e as paradas que você favoritou.</li>
          <li><b>Viagem atual:</b> a linha em que você disse estar, se está sentado(a) ou em pé e o horário. Some sozinha depois de 3 horas ou quando você desembarca.</li>
          <li><b>Sessão:</b> um código de acesso guardado no seu navegador para você continuar logado.</li>
        </ul>
        <p>Sua <b>localização</b> só é usada se você permitir, apenas no aparelho, para centralizar o mapa: ela não é enviada nem guardada. O app não usa anúncios, rastreadores nem análise de uso.</p>

        <h2 className="cf-s">3. Para que servem</h2>
        <p>Para criar e proteger a sua conta, mostrar os seus favoritos e a sua viagem em qualquer aparelho e calcular a lotação estimada das linhas. Não vendemos nem compartilhamos dados para publicidade. Base legal: execução do serviço que você pediu ao criar a conta (e o seu consentimento, no caso da foto).</p>

        <h2 className="cf-s">4. Com quem os dados passam</h2>
        <ul>
          <li><b>Supabase:</b> autenticação e banco de dados (guarda os dados da seção 2).</li>
          <li><b>Vercel:</b> hospedagem do site.</li>
          <li><b>OpenStreetMap:</b> imagens do mapa; o texto digitado quando você aperta Enter numa busca de endereço (mapa e Planeje sua viagem); e, no Planeje sua viagem, as coordenadas dos trechos a pé da opção que você abre, para traçar o caminho pelas ruas.</li>
          <li><b>Esri:</b> imagens de satélite, se você escolher essa camada.</li>
          <li><b>Google Fonts:</b> as fontes do app.</li>
        </ul>
        <p>Esses serviços recebem o endereço de IP do seu aparelho, como em qualquer site, e têm as próprias políticas.</p>

        <h2 className="cf-s">5. Por quanto tempo</h2>
        <p>Até você excluir a conta. Ao sair da conta, as cópias locais dos seus dados são apagadas deste aparelho. Mensagens enviadas por e-mail em “Reportar um problema” ficam na caixa de entrada do projeto.</p>

        <h2 className="cf-s">6. Seus direitos</h2>
        <p>Você pode, a qualquer momento: <b>confirmar e acessar</b> os seus dados e <b>baixar uma cópia</b> (Configurações &gt; Privacidade e dados &gt; Exportar meus dados); <b>corrigir</b> o nome (Perfil); <b>excluir a conta</b> e tudo o que ela guarda (Configurações &gt; Privacidade e dados &gt; Excluir minha conta); e pedir informações ou revogar o consentimento pelo e-mail acima.</p>

        <h2 className="cf-s">7. Segurança</h2>
        <p>A conexão usa HTTPS, cada pessoa só acessa os próprios dados (regras no banco) e a senha não é guardada em texto. Nenhum sistema é 100% seguro: use uma senha só sua.</p>

        <h2 className="cf-s">8. Crianças</h2>
        <p>O Empty-Bus não é voltado a crianças e não coleta dados de menores de 12 anos de forma intencional.</p>

        <h2 className="cf-s">9. Mudanças</h2>
        <p>Se esta política mudar, a data no topo é atualizada.</p>
      </section>
    </main>
  );
}
