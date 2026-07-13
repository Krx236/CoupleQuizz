# Couple Quiz — Firebase + Netlify

L'application utilise désormais **Cloud Firestore** via Firebase Admin dans ses routes API. SQLite et Prisma ne sont plus nécessaires au fonctionnement en production.

## Configuration Firebase

1. Créez un projet dans la [console Firebase](https://console.firebase.google.com/) et activez **Cloud Firestore** en mode production.
2. Dans **Project settings → Service accounts**, générez une nouvelle clé privée JSON.
3. Dans Netlify, ouvrez **Site configuration → Environment variables** et ajoutez :

   `FIREBASE_SERVICE_ACCOUNT` : le contenu complet et compacté du fichier JSON de la clé de service.

   Ne placez jamais cette clé dans le dépôt ni dans une variable commençant par `NEXT_PUBLIC_`.
4. Déployez les règles de [firestore.rules](firestore.rules) depuis la console Firebase. Elles bloquent tout accès direct côté navigateur : les routes serveur Netlify restent autorisées via Firebase Admin.

## Initialisation des questions

Après avoir défini les variables Firebase sur votre machine, exécutez une seule fois :

```bash
npm install
npm run seed:firebase
```

Cela ajoute la banque de questions à la collection `questions` de Firestore. Ne relancez pas la commande sans vider la collection, car elle ajoute de nouveaux documents.

## Déploiement Netlify

1. Poussez ce dossier sur GitHub/GitLab et importez le dépôt dans Netlify.
2. Netlify détecte automatiquement [netlify.toml](netlify.toml) : commande de build `npm run build`, Node 20 et adaptateur Next.js.
3. Ajoutez `FIREBASE_SERVICE_ACCOUNT` dans les variables d'environnement Netlify, puis déployez.

Les collections Firestore utilisées sont `couples`, `users`, `questions`, `sentQuestions` et `achievements`.
