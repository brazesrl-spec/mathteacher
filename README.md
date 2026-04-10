# Dérivées — Tuteur interactif

Application Next.js pour apprendre à calculer des dérivées étape par étape. Conçue pour les lycéens belges.

## Installation

```bash
npm install
```

## Configuration

Copier le fichier d'environnement et ajouter ta clé API Anthropic :

```bash
cp .env.local.example .env.local
```

Éditer `.env.local` et remplir `ANTHROPIC_API_KEY` avec ta clé depuis [console.anthropic.com](https://console.anthropic.com/).

## Développement

```bash
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000).

## Déploiement sur Vercel

1. Push le projet sur GitHub
2. Importer le repo sur [vercel.com](https://vercel.com)
3. Ajouter la variable d'environnement `ANTHROPIC_API_KEY` dans les settings du projet
4. Déployer

Ou via CLI :

```bash
npm i -g vercel
vercel deploy
```
