import React from 'react';
import {UtensilsCrossed,QrCode,ChefHat,Receipt,Bell,Printer,Smartphone,ShieldCheck,ArrowRight,Check,Users,LayoutDashboard,MessageCircle} from 'lucide-react';

// Preencha com o seu WhatsApp (somente números, com DDI e DDD) para ativar os botões de contato.
// Exemplo: '5511987654321'. Vazio, os botões levam para o acesso ao sistema.
const WHATSAPP='5561993820786';
const PRICE='R$ 129';
const contact=WHATSAPP?`https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Olá! Quero conhecer o Comanda Fácil para o meu restaurante.')}`:'/';

const features=[
 [QrCode,'Pedido pelo QR da mesa','O cliente lê o QR, informa o nome e pede pelo celular, sem baixar aplicativo.'],
 [ChefHat,'Cozinha organizada','Pedidos chegam na hora, com etapas: novo, aceito, em preparo e pronto.'],
 [Printer,'Comanda impressa','Impressão automática em impressora térmica de 58 ou 80 mm.'],
 [Receipt,'Conta por pessoa','Cada cliente vê o próprio consumo. O caixa confere tudo antes de fechar.'],
 [Smartphone,'Pix com valor exato','QR Pix com o total da mesa no celular do cliente e na pré-conta.'],
 [Bell,'Chamar garçom','O cliente chama o atendente ou pede a conta com um toque.'],
 [Users,'Equipe com PIN','Garçom e cozinha entram com PIN de 6 números no tablet do salão.'],
 [LayoutDashboard,'Resultados do dia','Vendas, ticket médio, campeões de venda e horários de pico.'],
];

function Brand(){return <div className="brand"><span className="brand-icon"><UtensilsCrossed size={22}/></span><span>Comanda<span className="font-light"> Fácil</span></span></div>}
function CTA({children='Quero uma demonstração',className='btn primary'}){return <a className={className} href={contact} {...(WHATSAPP?{target:'_blank',rel:'noreferrer'}:{})}>{WHATSAPP&&<MessageCircle size={18}/>}{children}<ArrowRight size={18}/></a>}

export default function Landing(){
 return <div className="landing">
  <header className="landing-nav"><Brand/><nav><a href="#recursos">Recursos</a><a href="#como">Como funciona</a><a href="#preco">Preço</a><a className="btn" href="/">Entrar</a></nav></header>
  <section className="landing-hero">
   <div>
    <span className="eyebrow">PARA BARES E RESTAURANTES COM ATENDIMENTO NA MESA</span>
    <h1>Seu cliente pede pela mesa.<br/><em>Nenhum pedido se perde.</em></h1>
    <p>O Comanda Fácil coloca o cardápio no celular do cliente, envia os pedidos direto para a cozinha e fecha a conta separada por pessoa, com Pix no valor exato.</p>
    <div className="landing-actions"><CTA/><a className="btn ghost" href="#como">Ver como funciona</a></div>
    <ul className="landing-proof"><li><Check size={16}/> Sem aplicativo para o cliente</li><li><Check size={16}/> Implantação em 1 dia</li><li><Check size={16}/> Sem fidelidade</li></ul>
   </div>
   <div className="landing-mock" aria-hidden="true">
    <div className="mock-phone"><div className="mock-bar">Mesa 07</div><div className="mock-item"><span/><div><b>Hambúrguer da casa</b><small>Pão brioche, cheddar</small></div><strong>R$ 38</strong></div><div className="mock-item"><span/><div><b>Chopp 500 ml</b><small>Pilsen gelado</small></div><strong>R$ 16</strong></div><div className="mock-item"><span/><div><b>Batata rústica</b><small>Alecrim e páprica</small></div><strong>R$ 24</strong></div><div className="mock-cta">Enviar pedido · R$ 78</div></div>
    <div className="mock-ticket"><b>MESA 07</b><small>#A3F9C2 · 20:41</small><hr/><p>1x Hambúrguer da casa</p><p className="obs">OBS: sem cebola</p><p>1x Chopp 500 ml</p><p>1x Batata rústica</p></div>
   </div>
  </section>
  <section className="landing-strip"><div><strong>Menos idas e vindas</strong><span>O garçom foca em servir, não em anotar.</span></div><div><strong>Mais pedidos por mesa</strong><span>Cardápio com fotos sempre à mão.</span></div><div><strong>Conta sem confusão</strong><span>Cada um sabe exatamente o que consumiu.</span></div></section>
  <section id="recursos" className="landing-section"><span className="eyebrow">RECURSOS</span><h2>Tudo o que o salão precisa, nada que atrapalhe.</h2><div className="landing-grid">{features.map(([Icon,title,text])=><article key={title}><span><Icon size={22}/></span><h3>{title}</h3><p>{text}</p></article>)}</div></section>
  <section id="como" className="landing-section landing-steps"><span className="eyebrow">COMO FUNCIONA</span><h2>Do QR Code à conta fechada.</h2><ol><li><b>1</b><div><h3>O cliente lê o QR da mesa</h3><p>Informa o nome e navega pelo cardápio com fotos.</p></div></li><li><b>2</b><div><h3>A cozinha recebe e imprime</h3><p>Alerta sonoro, comanda impressa e acompanhamento por etapa.</p></div></li><li><b>3</b><div><h3>O garçom entrega e atende chamados</h3><p>O painel do salão mostra quem chamou e o que está pronto.</p></div></li><li><b>4</b><div><h3>A conta fecha certinha</h3><p>Consumo por pessoa, Pix com valor exato e conferência do caixa.</p></div></li></ol></section>
  <section id="preco" className="landing-section landing-price"><div className="price-card"><span className="eyebrow">PLANO ÚNICO</span><h2>{PRICE}<small>/mês</small></h2><p>Mesas, pedidos e usuários sem limite de quantidade.</p><ul>{['Cardápio digital com fotos','Pedidos pelo QR da mesa','Painel de cozinha e salão','Impressão de comandas','Pix na conta','Relatórios de vendas','Implantação assistida: cadastramos seu cardápio'].map(i=><li key={i}><Check size={17}/>{i}</li>)}</ul><CTA className="btn primary w-full">Começar agora</CTA><small>30 dias grátis para testar. Sem fidelidade, cancele quando quiser.</small></div><div className="price-note"><ShieldCheck size={28}/><h3>Seus dados protegidos</h3><p>Senhas criptografadas, acessos individuais por função e histórico de alterações. Cada restaurante vê somente os próprios dados.</p><p className="muted">O Comanda Fácil não emite nota fiscal nem faz controle de estoque. Ele cuida do atendimento: do pedido ao fechamento da conta.</p></div></section>
  <footer className="landing-footer"><Brand/><span>© {new Date().getFullYear()} Comanda Fácil · Atendimento que flui.</span><a href="/">Acesso da equipe</a></footer>
 </div>;
}
