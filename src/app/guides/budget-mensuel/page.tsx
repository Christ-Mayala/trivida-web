import Link from 'next/link';
import { publicMetadata } from '@/lib/seo';
import site from '../../landing.module.css';

export const metadata = publicMetadata('/guides/budget-mensuel');

export default function Guide() {
  return (
    <>
      <h1>Comment faire son budget mensuel en francs CFA ?</h1>
      <p>Avec 250 000 F CFA de revenus, combien reste-t-il pour les courses après le loyer, les transports et l’épargne ? Voici un exemple de mois en XAF, à adapter à vos propres dépenses.</p>
      <h2>Partir des revenus reçus</h2>
      <p>Dans Transactions, saisissez le salaire reçu, soit 250 000 F CFA. Si un client vous doit encore 30 000 F CFA, attendez son règlement pour le compter dans votre argent disponible.</p>
      <h2>Répartir les 250 000 F CFA</h2>
      <p>Réservez 80 000 F pour le loyer, 25 000 F pour les transports et 15 000 F pour les factures. Ces trois postes représentent 120 000 F. Il reste 130 000 F à répartir.</p>
      <p>Avec une enveloppe de 75 000 F pour les courses et 30 000 F pour un projet, la marge pour les autres dépenses est de <strong>25 000 F CFA</strong>.</p>
      <h2>Faire le point en cours de mois</h2>
      <p>Si les courses ont déjà coûté 48 000 F, il reste 27 000 F sur ce poste. Dans Budget, comparez ce montant aux achats prévus avant la fin du mois.</p>
      <p>Dans Épargne, associez le versement de 30 000 F à votre projet ou gardez-le en épargne libre. Pour un objectif de 180 000 F en partant de zéro, six versements identiques suffisent.</p>
      <Link className={site.primary} href="/budget">Ouvrir mon budget</Link>
    </>
  );
}
