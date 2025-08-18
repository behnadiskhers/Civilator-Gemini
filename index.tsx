import { GoogleGenAI, Type } from "@google/genai";

// --- DOM Element Selection ---
const promptInput = document.getElementById('prompt-input') as HTMLTextAreaElement;
const translateButton = document.getElementById('translate-button') as HTMLButtonElement;
const outputContainer = document.getElementById('output-container') as HTMLDivElement;
const loader = document.getElementById('loader') as HTMLDivElement;

// --- Gemini API Initialization ---
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- System Instruction for the AI Model ---
const systemInstruction = `You are a highly skilled translator specializing in Civil Engineering. Your task is to accurately translate texts from English to Persian. You must first split the input text into individual sentences. For each sentence, break it down into meaningful, translatable units (words or short phrases). You must return the output as a structured JSON array. Each object in the array represents a sentence and must contain a 'translationUnits' key. The value of 'translationUnits' should be an array of objects, where each object has a 'source' (the original English unit) and a 'target' (the corresponding Persian translation). This structure is crucial for mapping words/phrases between the two languages. Adhere strictly to the provided JSON schema.`;

// --- Define the expected JSON schema for the response ---
const responseSchema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      translationUnits: {
        type: Type.ARRAY,
        description: "An array of translation units for a single sentence.",
        items: {
          type: Type.OBJECT,
          properties: {
            source: {
              type: Type.STRING,
              description: "The original English word or phrase.",
            },
            target: {
              type: Type.STRING,
              description: "The corresponding Persian translation of the source.",
            },
          },
          required: ["source", "target"],
        },
      },
    },
    required: ["translationUnits"],
  },
};


/**
 * Renders the translation units in the output container, with corresponding source/target words wrapped in spans for hover effects.
 * @param sentences - Array of sentence objects, each containing translation units.
 */
function renderTranslationPairs(sentences: { translationUnits: { source: string, target: string }[] }[]) {
  outputContainer.innerHTML = ''; // Clear previous content

  sentences.forEach((sentence, sentenceIndex) => {
    const pairDiv = document.createElement('div');
    pairDiv.className = 'sentence-pair';

    const originalDiv = document.createElement('div');
    originalDiv.className = 'original-text';
    originalDiv.lang = 'en';
    originalDiv.dir = 'ltr';

    const translationDiv = document.createElement('div');
    translationDiv.className = 'translated-text';

    sentence.translationUnits.forEach((unit, unitIndex) => {
      const uniqueId = `s${sentenceIndex}-u${unitIndex}`;

      // Create and append the English (source) span
      const sourceSpan = document.createElement('span');
      sourceSpan.textContent = unit.source;
      sourceSpan.dataset.wordId = uniqueId;
      originalDiv.appendChild(sourceSpan);
      originalDiv.appendChild(document.createTextNode(' ')); // re-add space

      // Create and append the Persian (target) span
      const targetSpan = document.createElement('span');
      targetSpan.textContent = unit.target;
      targetSpan.dataset.wordId = uniqueId;
      translationDiv.appendChild(targetSpan);
      translationDiv.appendChild(document.createTextNode(' ')); // re-add space
    });

    pairDiv.appendChild(translationDiv);
    pairDiv.appendChild(originalDiv);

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
    const sentences = JSON.parse(jsonString);
    renderTranslationPairs(sentences);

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

// --- Event Handling ---

/**
 * Handles hovering over a word to highlight its counterpart.
 * @param event The mouse event.
 */
function handleWordHover(event: MouseEvent) {
  const target = event.target as HTMLElement;
  if (target.tagName === 'SPAN' && target.dataset.wordId) {
    const wordId = target.dataset.wordId;
    document.querySelectorAll(`[data-word-id="${wordId}"]`).forEach(el => {
      el.classList.add('word-highlight');
    });
  }
}

/**
 * Handles mouse leaving a word to remove highlighting.
 * @param event The mouse event.
 */
function handleWordLeave(event: MouseEvent) {
  const target = event.target as HTMLElement;
  if (target.tagName === 'SPAN' && target.dataset.wordId) {
    const wordId = target.dataset.wordId;
    document.querySelectorAll(`[data-word-id="${wordId}"]`).forEach(el => {
      el.classList.remove('word-highlight');
    });
  }
}

outputContainer.addEventListener('mouseover', handleWordHover);
outputContainer.addEventListener('mouseout', handleWordLeave);
translateButton.addEventListener('click', handleTranslate);
