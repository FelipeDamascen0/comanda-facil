-- Forma de pagamento escolhida pelo cliente ao pedir a conta: pix, card (levar maquininha), cash (levar troco) ou counter (paga no caixa).
ALTER TABLE calls ADD COLUMN pay_method TEXT NOT NULL DEFAULT '';
