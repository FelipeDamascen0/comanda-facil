// O que a equipe precisa fazer conforme a forma de pagamento escolhida pelo cliente.
export const STAFF_PAY={
 pix:{short:'Pix',todo:'Vai pagar com Pix. Confira no app do banco'},
 card:{short:'Cartão',todo:'Levar a maquininha'},
 cash:{short:'Dinheiro',todo:'Levar troco'},
 counter:{short:'No caixa',todo:'Vai pagar no caixa'},
};
export const billTitle=c=>STAFF_PAY[c.pay_method]?`Pediu a conta · ${STAFF_PAY[c.pay_method].short}`:'Pediu a conta';
