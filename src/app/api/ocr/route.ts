import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const OCR_PROMPT = `Tu vois une photo d'un exercice de maths.
Extrais uniquement la ou les fonctions f(x) à dériver.
Réponds UNIQUEMENT en JSON valide sans backticks ni texte autour :
{ "functions": ["3x^2 + 5x - 7", "sin(x^2)"] }
Utilise la notation : ^ pour exposants, sqrt() pour racines, sin/cos/tan/ln/log() pour fonctions.
Si tu vois plusieurs exercices, liste-les tous.
Si tu ne vois aucune fonction à dériver, réponds : { "functions": [] }`;

type ImageMediaType = "image/jpeg" | "image/png" | "image/gif" | "image/webp";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "Aucun fichier envoyé" },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const base64 = buffer.toString("base64");
    const mediaType = file.type;
    const isPdf = mediaType === "application/pdf";

    const client = new Anthropic();

    const content: Anthropic.MessageCreateParams["messages"][0]["content"] = [
      isPdf
        ? {
            type: "document" as const,
            source: {
              type: "base64" as const,
              media_type: "application/pdf" as const,
              data: base64,
            },
          }
        : {
            type: "image" as const,
            source: {
              type: "base64" as const,
              media_type: mediaType as ImageMediaType,
              data: base64,
            },
          },
      {
        type: "text" as const,
        text: OCR_PROMPT,
      },
    ];

    const message = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 500,
      messages: [
        {
          role: "user",
          content,
        },
      ],
    });

    const text =
      message.content[0].type === "text" ? message.content[0].text : "";

    const parsed = JSON.parse(text);

    return NextResponse.json(parsed);
  } catch (error) {
    console.error("Erreur OCR:", error);
    return NextResponse.json(
      { error: "Impossible de lire l'exercice" },
      { status: 500 }
    );
  }
}
