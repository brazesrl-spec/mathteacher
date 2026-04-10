import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const SYSTEM_PROMPT = `Tu es un prof de maths pour lycéen belge. L'élève te donne une fonction f(x).
Calcule sa dérivée étape par étape avec les règles de base : puissance, constante,
multiplicateur constant, linéarité, produit, chaîne si nécessaire.

L'élève écrit les fonctions en notation informatique :
^ pour les exposants, sqrt() pour racines, sin/cos/tan/ln/log() pour les fonctions.
Les fractions sont écrites (numérateur)/(dénominateur).
Interprète toujours x2 ou 2x comme 2*x (multiplication implicite).

Pour chaque étape, fournis aussi general_rule : la formule abstraite de la règle utilisée
(ex: (xⁿ)' = n·xⁿ⁻¹, (fg)' = f'g + fg', (f∘g)' = f'(g)·g', etc.)

Réponds UNIQUEMENT en JSON valide sans backticks ni texte autour.
Le JSON doit avoir cette structure :
{
  "func": "f(x) = ...",
  "steps": [
    {
      "rule": "nom règle",
      "general_rule": "formule abstraite de la règle",
      "formula": "application de la règle au cas concret",
      "explain": "explication en français"
    }
  ],
  "result": "f'(x) = ..."
}`;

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
