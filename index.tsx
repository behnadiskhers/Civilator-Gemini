import { GoogleGenAI, Type } from "@google/genai";

// --- DOM Element Selection ---
const promptInput = document.getElementById('prompt-input') as HTMLTextAreaElement;
const translateButton = document.getElementById('translate-button') as HTMLButtonElement;
const outputContainer = document.getElementById('output-container') as HTMLDivElement;
const loader = document.getElementById('loader') as HTMLDivElement;

// --- Gemini API Initialization ---
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- System Instruction for the AI Model ---
const systemInstruction = `You are a highly skilled translator specializing in Civil Engineering. Your task is to accurately translate texts from English to Persian. You must first split the input text into individual sentences. Then, for each sentence, provide the original sentence and its professional Persian translation. You must return the output as a structured JSON array of objects, where each object has 'original' and 'translation' keys. Adhere strictly to the provided JSON schema.`;

// --- Define the expected JSON schema for the response ---
const responseSchema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      original: {
        type: Type.STRING,
        description: "The original English sentence.",
      },
      translation: {
        type: Type.STRING,
        description: "The expert Persian translation of the sentence.",
      },
    },
    required: ["original", "translation"],
  },
};

/**
 * Renders the sentence pairs in the output container.
 * @param pairs - Array of {original, translation} objects.
 */
function renderTranslationPairs(pairs: { original: string, translation: string }[]) {
  outputContainer.innerHTML = ''; // Clear previous content
  pairs.forEach(pair => {
    const pairDiv = document.createElement('div');
    pairDiv.className = 'sentence-pair';

    const originalDiv = document.createElement('div');
    originalDiv.className = 'original-text';
    originalDiv.textContent = pair.original;
    originalDiv.lang = 'en';
    originalDiv.dir = 'ltr';


    const translationDiv = document.createElement('div');
    translationDiv.className = 'translated-text';
    translationDiv.textContent = pair.translation;

    pairDiv.appendChild(originalDiv);
    pairDiv.appendChild(translationDiv);

    outputContainer.appendChild(pairDiv);
  });
}

/**
 * Handles the translation process when the button is clicked.
 */
async function handleTranslate() {
  const prompt = promptInput.value.trim();
  if (!prompt) {
    alert('لطفاً متنی برای ترجمه وارد کنید.');
    return;
  }

  // --- UI State Update: Start Loading ---
  translateButton.disabled = true;
  outputContainer.innerHTML = '';
  loader.style.display = 'block';

  try {
    const fullPrompt = `Please process the following text:\n\n${prompt}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: responseSchema,
      },
    });

    const jsonString = response.text;
    const translationPairs = JSON.parse(jsonString);
    renderTranslationPairs(translationPairs);

  } catch (error) {
    // --- Error Handling ---
    console.error('Error during translation:', error);
    outputContainer.innerHTML = `<p class="error">خطایی در هنگام ترجمه یا پردازش پاسخ رخ داد. لطفاً دوباره تلاش کنید یا فرمت متن را بررسی نمایید.</p>`;
  } finally {
    // --- UI State Update: End Loading ---
    loader.style.display = 'none';
    translateButton.disabled = false;
  }
}

// --- Event Listener ---
translateButton.addEventListener('click', handleTranslate);