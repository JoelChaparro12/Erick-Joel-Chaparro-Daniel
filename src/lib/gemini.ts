import { GoogleGenAI, Type, ThinkingLevel, Modality } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY || "";

export const ai = new GoogleGenAI({ apiKey });

export const models = {
  flash: "gemini-3-flash-preview",
  pro: "gemini-3.1-pro-preview",
  lite: "gemini-3.1-flash-lite-preview",
  image: "gemini-2.5-flash-image",
};

export async function generateFleetInsight(prompt: string) {
  const response = await ai.models.generateContent({
    model: models.flash,
    contents: prompt,
    config: {
      systemInstruction: "Eres un experto en gestión de flotas para RutaGO. Proporciona análisis precisos y recomendaciones basadas en datos.",
    },
  });
  return response.text;
}

export async function chatWithGemini(messages: { role: 'user' | 'model', text: string }[], highThinking = false) {
  const model = highThinking ? models.pro : models.lite;
  const chat = ai.chats.create({
    model,
    config: {
      thinkingConfig: highThinking ? { thinkingLevel: ThinkingLevel.HIGH } : undefined,
    }
  });

  // Reconstruct history
  const lastMessage = messages[messages.length - 1];
  const response = await chat.sendMessage({ message: lastMessage.text });
  return response.text;
}

export async function generateVehicleImage(prompt: string, aspectRatio: "1:1" | "16:9" | "9:16" = "1:1") {
  const response = await ai.models.generateContent({
    model: models.image,
    contents: {
      parts: [{ text: `Genera una imagen realista de un vehículo para una flota de transporte: ${prompt}` }],
    },
    config: {
      imageConfig: {
        aspectRatio,
      },
    },
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  return null;
}

export async function searchNearbyServices(location: { lat: number, lng: number }, query: string) {
  const response = await ai.models.generateContent({
    model: models.flash,
    contents: `Encuentra ${query} cerca de mi ubicación actual (${location.lat}, ${location.lng})`,
    config: {
      tools: [{ googleMaps: {} }],
      toolConfig: {
        retrievalConfig: {
          latLng: {
            latitude: location.lat,
            longitude: location.lng,
          }
        }
      }
    },
  });
  
  const text = response.text;
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  
  return { text, chunks };
}
