// Contract reserved for future online payments. The current release records only
// payments received in person; software subscription billing is independent.
export class PaymentProvider {
 async createCharge(){throw new Error('Pagamento online ainda não habilitado.');}
 async verifyWebhook(){throw new Error('Pagamento online ainda não habilitado.');}
 async fetchPayment(){throw new Error('Pagamento online ainda não habilitado.');}
}
