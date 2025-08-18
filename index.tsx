import { GoogleGenAI, Type } from "@google/genai";

// --- DOM Element Selection ---
const promptInput = document.getElementById('prompt-input') as HTMLTextAreaElement;
const translateButton = document.getElementById('translate-button') as HTMLButtonElement;
const outputContainer = document.getElementById('output-container') as HTMLDivElement;
const loader = document.getElementById('loader') as HTMLDivElement;
const speedControl = document.getElementById('speed-control') as HTMLInputElement;
const speedValue = document.getElementById('speed-value') as HTMLSpanElement;
const highlightedWordsContainer = document.getElementById('highlighted-words-container') as HTMLDivElement;

// --- Gemini API Initialization ---
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- Application State ---
type HighlightedWord = { source: string; target: string; };
let highlightedWords: HighlightedWord[] = JSON.parse(localStorage.getItem('highlightedWords') || '[]');

// --- Speech Synthesis Setup ---
let selectedVoice: SpeechSynthesisVoice | null = null;

function loadAndSelectVoice() {
  const voices = window.speechSynthesis.getVoices();
  const englishVoices = voices.filter(voice => voice.lang.startsWith('en-'));
  selectedVoice =
    englishVoices.find(v => v.name.includes('Google') && v.lang === 'en-US') ||
    englishVoices.find(v => v.name.includes('Natural') && v.lang === 'en-US') ||
    englishVoices.find(v => v.name === 'Alex') ||
    englishVoices.find(v => v.name === 'Samantha') ||
    englishVoices.find(v => v.lang === 'en-US') ||
    englishVoices[0] ||
    null;
}

window.speechSynthesis.onvoiceschanged = loadAndSelectVoice;
loadAndSelectVoice();

// --- AI Model Configuration ---
const systemInstruction = `You are a highly skilled translator specializing in Civil Engineering. Your primary task is to accurately translate texts from English to Persian. For all technical and specialized Civil Engineering terms, you MUST reference the knowledge base at https://www.ir-translate.com/PU/Dictionary/DictionaryPage.aspx?field=15 to ensure the translations are professional and contextually correct. Do not cite this source in your output. Your process is to: 1. Split the input text into individual sentences. 2. For each sentence, break it down into meaningful, translatable units (words or short phrases). 3. Return the output as a structured JSON array. Each object in the array represents a sentence and must contain a 'translationUnits' key. The value of 'translationUnits' should be an array of objects, where each object has a 'source' (the original English unit) and a 'target' (the corresponding Persian translation). This structure is crucial for mapping words/phrases between the two languages. Adhere strictly to the provided JSON schema.`;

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
            source: { type: Type.STRING, description: "The original English word or phrase." },
            target: { type: Type.STRING, description: "The corresponding Persian translation of the source." },
          },
          required: ["source", "target"],
        },
      },
    },
    required: ["translationUnits"],
  },
};

// --- Rendering Functions ---

/**
 * Renders the translation pairs from the AI response.
 * @param sentences - Array of sentence objects from the AI.
 */
function renderTranslationPairs(sentences: { translationUnits: { source: string, target: string }[] }[]) {
  outputContainer.innerHTML = '';
  sentences.forEach((sentence, sentenceIndex) => {
    const pairDiv = document.createElement('div');
    pairDiv.className = 'sentence-pair';

    const originalDiv = document.createElement('div');
    originalDiv.className = 'original-text';
    originalDiv.lang = 'en';
    originalDiv.dir = 'ltr';

    const wordsContainer = document.createElement('div');
    let fullSentenceText = '';

    const translationDiv = document.createElement('div');
    translationDiv.className = 'translated-text';

    sentence.translationUnits.forEach((unit, unitIndex) => {
      const uniqueId = `s${sentenceIndex}-u${unitIndex}`;
      const sourceSpan = document.createElement('span');
      sourceSpan.textContent = unit.source;
      sourceSpan.dataset.wordId = uniqueId;
      wordsContainer.appendChild(sourceSpan);
      wordsContainer.appendChild(document.createTextNode(' '));
      fullSentenceText += unit.source + ' ';

      const targetSpan = document.createElement('span');
      targetSpan.textContent = unit.target;
      targetSpan.dataset.wordId = uniqueId;
      translationDiv.appendChild(targetSpan);
      translationDiv.appendChild(document.createTextNode(' '));
    });

    const ttsButton = document.createElement('button');
    ttsButton.className = 'tts-button';
    ttsButton.setAttribute('aria-label', 'Read sentence aloud');
    ttsButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>`;
    ttsButton.addEventListener('click', () => speakText(fullSentenceText.trim()));

    originalDiv.appendChild(ttsButton);
    originalDiv.appendChild(wordsContainer);
    pairDiv.appendChild(translationDiv);
    pairDiv.appendChild(originalDiv);
    outputContainer.appendChild(pairDiv);
  });
}

/**
 * Renders the "Highlighted Words" page from localStorage.
 */
function renderHighlightedWordsPage() {
    highlightedWordsContainer.innerHTML = ''; // Clear previous content

    if (highlightedWords.length === 0) {
        highlightedWordsContainer.innerHTML = `<p class="placeholder">هنوز کلمه‌ای هایلایت نشده است. برای ذخیره، روی یک کلمه در صفحه اصلی کلیک کنید.</p>`;
        return;
    }

    highlightedWords.forEach((word, index) => {
        const card = document.createElement('div');
        card.className = 'highlight-card';

        const content = document.createElement('div');
        content.className = 'highlight-card-content';
        content.innerHTML = `
            <p class="persian-word">${word.target}</p>
            <p class="english-word">${word.source}</p>
        `;

        const actions = document.createElement('div');
        actions.className = 'highlight-card-actions';

        const ttsButton = document.createElement('button');
        ttsButton.className = 'tts-button';
        ttsButton.setAttribute('aria-label', `Read "${word.source}" aloud`);
        ttsButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>`;
        ttsButton.addEventListener('click', () => speakText(word.source));

        const dictionaryButton = document.createElement('button');
        dictionaryButton.className = 'dictionary-button';
        dictionaryButton.setAttribute('aria-label', `Look up "${word.source}" in Cambridge Dictionary`);
        dictionaryButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>`;
        dictionaryButton.addEventListener('click', () => {
            const searchQuery = encodeURIComponent(word.source.trim());
            const url = `https://dictionary.cambridge.org/us/search/direct/?q=${searchQuery}`;
            window.open(url, '_blank');
        });

        const removeButton = document.createElement('button');
        removeButton.className = 'remove-button';
        removeButton.setAttribute('aria-label', `Remove "${word.target}"`);
        removeButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>`;
        removeButton.addEventListener('click', () => {
            highlightedWords.splice(index, 1);
            localStorage.setItem('highlightedWords', JSON.stringify(highlightedWords));
            renderHighlightedWordsPage(); // Re-render the page
        });
        
        actions.appendChild(ttsButton);
        actions.appendChild(dictionaryButton);
        actions.appendChild(removeButton);
        card.appendChild(content);
        card.appendChild(actions);
        highlightedWordsContainer.appendChild(card);
    });
}


// --- Core Functionality ---

/**
 * Uses the SpeechSynthesis API to read text aloud.
 * @param text The text to be spoken.
 */
function speakText(text: string) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    if (selectedVoice) {
        utterance.voice = selectedVoice;
    }
    if (speedControl) {
        utterance.rate = parseFloat(speedControl.value);
    }
    window.speechSynthesis.speak(utterance);
}

/**
 * Handles the main translation process.
 */
async function handleTranslate() {
  const prompt = promptInput.value.trim();
  if (!prompt) {
    alert('لطفاً متنی برای ترجمه وارد کنید.');
    return;
  }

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

    const sentences = JSON.parse(response.text);
    renderTranslationPairs(sentences);

  } catch (error) {
    console.error('Error during translation:', error);
    outputContainer.innerHTML = `<p class="error">خطایی در هنگام ترجمه یا پردازش پاسخ رخ داد. لطفاً دوباره تلاش کنید یا فرمت متن را بررسی نمایید.</p>`;
  } finally {
    loader.style.display = 'none';
    translateButton.disabled = false;
  }
}

// --- SPA Navigation & Theme ---

/**
 * Shows the specified page and hides others.
 * @param pageId The ID of the page to show.
 */
function showPage(pageId: string) {
    document.querySelectorAll('.page').forEach(page => {
        page.classList.toggle('hidden', page.id !== pageId);
    });
    if (pageId === 'highlighted-page') {
        renderHighlightedWordsPage();
    }
}

/**
 * Sets up the sidebar navigation links.
 */
function setupNavigation() {
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetPage = (e.currentTarget as HTMLElement).dataset.page;
            if (targetPage) {
                navLinks.forEach(l => l.classList.remove('active'));
                link.classList.add('active');
                showPage(targetPage);
            }
        });
    });
}

/**
 * Applies a theme to the application.
 * @param theme The name of the theme to apply.
 */
function applyTheme(theme: string) {
    if (theme === 'default') {
        document.body.removeAttribute('data-theme');
    } else {
        document.body.dataset.theme = theme;
    }
    document.querySelectorAll('.theme-option').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-theme') === theme);
    });
}

/**
 * Sets up the theme selection controls.
 */
function setupThemeSelector() {
    const THEME_KEY = 'selectedTheme';
    const themeSelector = document.getElementById('theme-selector');
    
    themeSelector?.addEventListener('click', (e) => {
        const target = e.target as HTMLButtonElement;
        // Check if the click is on the button itself or a child element
        const button = target.closest('.theme-option');
        if (button) {
            const theme = button.getAttribute('data-theme');
            if (theme) {
                localStorage.setItem(THEME_KEY, theme);
                applyTheme(theme);
            }
        }
    });

    const savedTheme = localStorage.getItem(THEME_KEY) || 'default';
    applyTheme(savedTheme);
}


// --- Event Handlers ---

function handleWordHover(event: MouseEvent) {
  const target = event.target as HTMLElement;
  if (target.tagName === 'SPAN' && target.dataset.wordId) {
    const wordId = target.dataset.wordId;
    document.querySelectorAll(`[data-word-id="${wordId}"]`).forEach(el => {
      el.classList.add('word-highlight');
    });
  }
}

function handleWordLeave(event: MouseEvent) {
  const target = event.target as HTMLElement;
  if (target.tagName === 'SPAN' && target.dataset.wordId) {
    const wordId = target.dataset.wordId;
    document.querySelectorAll(`[data-word-id="${wordId}"]`).forEach(el => {
      el.classList.remove('word-highlight');
    });
  }
}

function handleWordClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (target.tagName === 'SPAN' && target.dataset.wordId) {
        const wordId = target.dataset.wordId;
        const sourceEl = outputContainer.querySelector(`.original-text span[data-word-id="${wordId}"]`) as HTMLElement;
        const targetEl = outputContainer.querySelector(`.translated-text span[data-word-id="${wordId}"]`) as HTMLElement;
        
        if (sourceEl && targetEl) {
            const newWord: HighlightedWord = {
                source: sourceEl.textContent || '',
                target: targetEl.textContent || ''
            };

            // Avoid duplicates
            if (!highlightedWords.some(w => w.source === newWord.source && w.target === newWord.target)) {
                highlightedWords.push(newWord);
                localStorage.setItem('highlightedWords', JSON.stringify(highlightedWords));
                
                // Visual feedback
                const elementsToAnimate = document.querySelectorAll(`[data-word-id="${wordId}"]`);
                elementsToAnimate.forEach(el => {
                    el.classList.add('word-saved');
                    el.addEventListener('animationend', () => el.classList.remove('word-saved'), { once: true });
                });
            }
        }
    }
}

// --- Initial Setup ---
document.addEventListener('DOMContentLoaded', () => {
    setupNavigation();
    setupThemeSelector();
    showPage('main-page'); // Show the main page by default

    speedControl?.addEventListener('input', () => {
        if (speedValue) {
            speedValue.textContent = `${parseFloat(speedControl.value).toFixed(1)}x`;
        }
    });

    outputContainer.addEventListener('mouseover', handleWordHover);
    outputContainer.addEventListener('mouseout', handleWordLeave);
    outputContainer.addEventListener('click', handleWordClick);
    translateButton.addEventListener('click', handleTranslate);
});