
import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function getBallzCommentary(score: number, lastEvent: 'milestone' | 'game_over'): Promise<string> {
  try {
    const prompt = lastEvent === 'milestone' 
      ? `The player just reached a score of ${score} in a game called 'Ballz Collector' where they collect tokens that say 'BALLZ'. Write a witty, short (10 words max) encouraging comment full of ball-themed puns.`
      : `The player just lost in 'Ballz Collector' with a final score of ${score}. Write a funny, slightly roasting, ball-themed pun about their defeat. Keep it under 10 words.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        temperature: 0.9,
        maxOutputTokens: 50,
      },
    });

    return response.text?.trim() || "Keep rolling!";
  } catch (error) {
    console.error("Gemini Error:", error);
    return score > 0 ? "Those are some shiny ballz!" : "Ready to play?";
  }
}
