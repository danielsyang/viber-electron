import OpenAI from "openai";

/**
 * OpenAI Service
 * Handles OpenAI API key management and client initialization
 */

let openaiClient: OpenAI | null = null;

/**
 * Get OpenAI API key from environment variables
 * @returns The OpenAI API key or undefined if not set
 */
export function getOpenAIAPIKey(): string | undefined {
  return process.env.OPENAI_API_KEY;
}

/**
 * Check if OpenAI API key is available
 * @returns True if API key is set, false otherwise
 */
export function hasOpenAIAPIKey(): boolean {
  const apiKey = getOpenAIAPIKey();
  return apiKey !== undefined && apiKey.trim() !== "";
}

/**
 * Initialize OpenAI client
 * @returns True if client was initialized successfully, false otherwise
 */
export async function initializeOpenAIClient(): Promise<boolean> {
  try {
    if (!hasOpenAIAPIKey()) {
      console.warn("OpenAI API key not found in environment variables");
      return false;
    }

    const apiKey = getOpenAIAPIKey();
    openaiClient = new OpenAI({
      apiKey: apiKey,
    });

    console.log("OpenAI client initialized successfully");
    return true;
  } catch (error) {
    console.error("Error initializing OpenAI client:", error);
    return false;
  }
}

/**
 * Generate a streaming response from OpenAI
 * @param context - The context including screen and audio data
 * @param prompt - The user's prompt/question
 * @returns AsyncGenerator that yields response chunks
 */
export async function* generateStreamingResponse(
  context: string,
  prompt: string
): AsyncGenerator<string> {
  try {
    if (!openaiClient) {
      throw new Error("OpenAI client not initialized");
    }

    const fullPrompt = `Context: ${context}\n\nUser Question: ${prompt}\n\nPlease provide a helpful response based on the context provided.`;

    console.log(
      "Generating streaming response with context length:",
      context.length
    );

    const stream = await openaiClient.chat.completions.create({
      model: "gpt-4",
      messages: [
        {
          role: "system",
          content:
            "You are a helpful AI assistant that analyzes screen captures and audio transcripts to provide contextual assistance.",
        },
        {
          role: "user",
          content: fullPrompt,
        },
      ],
      stream: true,
      max_tokens: 1000,
      temperature: 0.7,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        yield content;
      }
    }
  } catch (error) {
    console.error("Error generating streaming response:", error);
    throw error;
  }
}

/**
 * Generate a simple completion response (non-streaming)
 * @param context - The context including screen and audio data
 * @param prompt - The user's prompt/question
 * @returns The complete response as a string
 */
export async function generateResponse(
  context: string,
  prompt: string
): Promise<string> {
  try {
    if (!openaiClient) {
      throw new Error("OpenAI client not initialized");
    }

    const fullPrompt = `Context: ${context}\n\nUser Question: ${prompt}\n\nPlease provide a helpful response based on the context provided.`;

    console.log("Generating response with context length:", context.length);

    const completion = await openaiClient.chat.completions.create({
      model: "gpt-4",
      messages: [
        {
          role: "system",
          content:
            "You are a helpful AI assistant that analyzes screen captures and audio transcripts to provide contextual assistance.",
        },
        {
          role: "user",
          content: fullPrompt,
        },
      ],
      max_tokens: 1000,
      temperature: 0.7,
    });

    return completion.choices[0]?.message?.content || "No response generated";
  } catch (error) {
    console.error("Error generating response:", error);
    throw error;
  }
}

/**
 * Get the current OpenAI client instance
 * @returns The OpenAI client or null if not initialized
 */
export function getOpenAIClient(): OpenAI | null {
  return openaiClient;
}
