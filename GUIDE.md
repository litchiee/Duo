# Installer Duo
1. Sur supabase.com, créez un projet (région Europe). Dans SQL Editor, collez tout `schema.sql` puis Run.
2. Authentication > Providers > Email : désactivez « Confirm email » (sinon, confirmez par e-mail avant de vous connecter).
3. Project Settings > API : copiez l'URL et la clé `anon` (publique) dans `config.js`. Jamais la clé `service_role`.
4. Sur app.netlify.com/drop, glissez le dossier `duo`. Créez un compte Netlify pour garder le site.
5. iPhone : ouvrez l'adresse dans Safari, Partager, « Sur l'écran d'accueil ».
6. La première personne crée son compte, laisse le code vide et transmet le code affiché. La seconde crée son compte et le saisit.
7. Une fois reliés, désactivez « Allow new users to sign up » dans Supabase.

## À tester ensemble
Switch visible sur l'autre iPhone ; règle acceptée par les deux puis validée par l'autre ; récompense échangée ; note privée invisible pour l'autre ; suspension.

## Pas encore inclus
Notifications (push et objectifs atteints), photos et envoi de fichiers, vue calendrier, historique détaillé des modifications de règles.

## Confidentialité
Les données sont protégées par les règles d'accès de la base, mais sans chiffrement de bout en bout : l'administrateur du projet Supabase peut tout lire, y compris les notes privées.
