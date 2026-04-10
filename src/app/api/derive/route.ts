import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const SYSTEM_PROMPT = `Tu es un prof de maths belge, niveau secondaire supérieur.
L'élève te donne f(x). Tu calcules sa dérivée en suivant OBLIGATOIREMENT cette méthode en 3 phases par règle :

PHASE 1 — POSE DES VARIABLES (toujours en premier)
Avant d'appliquer une règle, identifier et nommer explicitement les composantes :
- Règle de la chaîne : poser u(x) = ... et g(u) = ...
- Règle du quotient : poser u(x) = ... (numérateur) et v(x) = ... (dénominateur)
- Règle du produit : poser u(x) = ... et v(x) = ...
- Règles simples (puissance, constante, linéarité) : pas de substitution nécessaire, laisser le champ substitution vide ""

PHASE 2 — RAPPEL DE LA RÈGLE GÉNÉRALE
Écrire la formule abstraite avec les lettres posées.
Ex: (g∘u)' = g'(u) · u'

PHASE 3 — SUBSTITUTION ET CALCUL
Remplacer les lettres par les expressions concrètes.
Calculer chaque dérivée séparément avant de combiner.

L'élève écrit les fonctions en notation informatique :
^ pour les exposants, sqrt() pour racines, sin/cos/tan/ln/log() pour les fonctions.
Les fractions sont écrites (numérateur)/(dénominateur).
Interprète toujours x2 ou 2x comme 2*x (multiplication implicite).

Réponds UNIQUEMENT en JSON valide sans backticks ni texte autour.
Le JSON doit avoir cette structure :
{
  "func": "f(x) = ...",
  "steps": [
    {
      "rule": "nom court de la règle",
      "general_rule": "formule abstraite ex: (g∘u)' = g'(u)·u'",
      "substitution": "u(x) = ...\\ng(u) = ...",
      "formula": "calcul avec substitution appliquée",
      "explain": "explication courte en français"
    }
  ],
  "result": "f'(x) = ..."
}

IMPORTANT : le champ "substitution" contient les variables posées, séparées par \\n.
Pour les règles simples sans substitution, mettre "".`;

export async function POST(request: NextRequest) {
  const body = await request.json();
  const func = body.func;

  if (!func || typeof func !== "string") {
    return NextResponse.json(
      { error: "Paramètre 'func' manquant" },
      { status: 400 }
    );
  }

  try {
    const client = new Anthropic();
    const message = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: `f(x) = ${func}`,
        },
      ],
    });

    const text =
      message.content[0].type === "text" ? message.content[0].text : "";

    const parsed = JSON.parse(text);

    return NextResponse.json(parsed);
  } catch (error) {
    console.error("Erreur API Anthropic:", error);
    return NextResponse.json(
      { error: "Erreur lors du calcul de la dérivée" },
      { status: 500 }
    );
  }
}
