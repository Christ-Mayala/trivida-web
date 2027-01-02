import Link from 'next/link';
import { publicMetadata } from '@/lib/seo';
import site from '../../landing.module.css';

export const metadata = publicMetadata('/guides/suivi-factures');

export default function Guide() {
  return (
    <>
      <h1>Comment suivre une facture payée en plusieurs fois ?</h1>
      <p>Une boutique vend une commande de tissus à 200 000 F CFA. Le client verse 75 000 F à la commande et promet de régler le reste à la livraison. Comment retrouver le solde sans compter la vente deux fois ?</p>
      <h2>Créer une seule facture</h2>
      <p>Dans Trivida Business, associez la facture au client et indiquez les articles vendus. Le total facturé reste de 200 000 F CFA, même si vous ne recevez qu’une partie du paiement.</p>
      <h2>Déduire chaque règlement</h2>
      <p>Après le premier acompte, le reste à encaisser est de 200 000 − 75 000 = <strong>125 000 F CFA</strong>. Si le client verse ensuite 50 000 F par Mobile Money, rattachez ce règlement à la même facture.</p>
      <p>Vous avez alors encaissé 125 000 F. Le solde dû est de 75 000 F. Vérifiez la date et le montant du transfert avant de le saisir pour éviter un doublon.</p>
      <h2>Clôturer la vente</h2>
      <p>Quand les derniers 75 000 F arrivent, les trois paiements couvrent le montant facturé. Vérifiez que le solde est à zéro. Pour calculer le bénéfice, tenez aussi compte du coût des tissus et des autres frais.</p>
      <Link className={site.primary} href="/invoices">Ouvrir mes factures</Link>
    </>
  );
}
