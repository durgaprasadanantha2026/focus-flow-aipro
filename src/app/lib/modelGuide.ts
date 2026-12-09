// Plain-language notes about the free in-browser models. Shown in the AI Tutor
// panel and on the landing page. Keep the ids in step with LOCAL_MODELS.

export type ModelGuideEntry = {
  id: string
  name: string
  size: string
  speed: string
  bestFor: string
  needs: string
}

export const MODEL_GUIDE: ModelGuideEntry[] = [
  {
    id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    name: 'Qwen 2.5 · 0.5B',
    size: '0.4 GB',
    speed: 'Fastest',
    bestFor: 'Short answers, simple summaries and quick checks.',
    needs: 'Works on almost any laptop and on phones.',
  },
  {
    id: 'Llama-3.2-3B-Instruct-q4f16_1-MLC',
    name: 'Llama 3.2 · 3B',
    size: '1.9 GB',
    speed: 'Fast',
    bestFor: 'General chat and everyday questions, with better wording than the 0.5B.',
    needs: 'About 2.5 GB of free GPU memory.',
  },
  {
    id: 'Phi-4-mini-instruct-q4f16_1-MLC',
    name: 'Phi-4 mini · 3.8B',
    size: '2.4 GB',
    speed: 'Balanced',
    bestFor: 'Step-by-step logic, math and careful explanations.',
    needs: 'About 3.5 GB of free GPU memory.',
  },
  {
    id: 'Qwen3.5-4B-q4f16_1-MLC',
    name: 'Qwen 3.5 · 4B',
    size: '2.4 GB',
    speed: 'Balanced',
    bestFor: 'Newer generation model for all-round study chat and note answers.',
    needs: 'About 4 GB of free GPU memory.',
  },
  {
    id: 'Qwen3.5-9B-q4f16_1-MLC',
    name: 'Qwen 3.5 · 9B',
    size: '5.3 GB',
    speed: 'Slowest',
    bestFor: 'The strongest answers of the five, for long or hard questions.',
    needs: 'A desktop GPU with about 6.5 GB free. It may not load on a phone.',
  },
]

export const THINKING_GUIDE = [
  { level: 'Low', text: 'Short, quick replies. Up to 512 tokens.' },
  { level: 'Med', text: 'Normal replies. Up to 1024 tokens.' },
  { level: 'High', text: 'Steps through the answer and checks facts. Up to 2048 tokens.' },
  { level: 'Max', text: 'Slowest and most careful: reasons in steps, checks the notes and looks for gaps. Up to 3072 tokens.' },
]
