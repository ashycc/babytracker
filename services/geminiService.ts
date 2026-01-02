
import { GoogleGenAI, Type } from "@google/genai";
import { LogEntry, LogType } from "../types";

// Fix: Strictly following guidelines for API key initialization using process.env.API_KEY
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeBabyLogs = async (logs: LogEntry[], question: string) => {
  try {
    const logSummary = logs.slice(0, 50).map(log => ({
      type: log.type,
      time: new Date(log.timestamp).toLocaleString(),
      details: log.details
    }));

    const systemInstruction = `
      You are an expert pediatric consultant and parenting coach. 
      You are analyzing recent baby activity logs to provide helpful, supportive, and scientifically-grounded advice.
      Always prioritize safety. If you see something concerning, suggest consulting a pediatrician.
      Keep your tone warm, encouraging, and concise.
    `;

    const prompt = `
      Current Baby Activity Logs: ${JSON.stringify(logSummary)}
      
      Parent's Question: "${question}"
      
      Please analyze the logs and answer the parent's question. Provide specific insights based on the patterns you see (e.g., feeding frequency, sleep duration).
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.7,
      }
    });

    return response.text || "I'm sorry, I couldn't generate an analysis at this moment.";
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return "Failed to analyze data. Please ensure your API key is valid and try again.";
  }
};

export const processVoiceLog = async (base64Audio: string) => {
  try {
    // Fix: Using the recommended { parts: [...] } structure and responseSchema for structured JSON
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-native-audio-preview-09-2025',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'audio/webm',
              data: base64Audio,
            },
          },
          {
            text: `
              Extract baby activity information from this audio. 
              Supported types: FEEDING, SLEEP, DIAPER, SOLIDS.
              For FEEDING: extract 'amount' (number in ml) and 'type' (BOTTLE or BREAST).
              For SLEEP: extract 'startTime' (HH:mm) and 'endTime' (HH:mm).
              For DIAPER: extract 'type' (WET, DIRTY, BOTH, DRY).
              For SOLIDS: extract 'food' (string).
            `,
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            type: {
              type: Type.STRING,
              description: "The type of activity: FEEDING, SLEEP, DIAPER, or SOLIDS",
            },
            details: {
              type: Type.OBJECT,
              properties: {
                amount: { type: Type.NUMBER },
                type: { type: Type.STRING },
                startTime: { type: Type.STRING },
                endTime: { type: Type.STRING },
                food: { type: Type.STRING },
              },
            },
          },
          required: ["type", "details"],
        },
      },
    });

    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.error("Voice processing error:", error);
    return null;
  }
};

export const transcribeAudio = async (base64Audio: string) => {
  try {
    // Fix: Using the recommended { parts: [...] } structure for multi-modal content
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-native-audio-preview-09-2025',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'audio/webm',
              data: base64Audio,
            },
          },
          {
            text: "Transcribe this audio description of a baby photo. Keep it concise.",
          },
        ],
      },
    });
    return response.text?.trim() || "";
  } catch (error) {
    console.error("Transcription error:", error);
    return "";
  }
};
