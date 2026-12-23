import type { InputTab, ProcessingMode, VoiceMode } from '../types/tts';

export interface StudioSample {
  id: string;
  title: string;
  categoryLabel: string;
  description: string;
  inputTab: InputTab;
  recommendedVoiceMode: VoiceMode;
  recommendedProcessingMode: ProcessingMode;
  deliveryPresetId: string;
  textContent?: string;
  slides?: Array<{
    id: string;
    name: string;
    url: string;
    mimeType: string;
  }>;
  focusPrompt?: string;
}

export const SAMPLE_SLIDES = {
  quarterlyGrowth: '/src/assets/images/sample_slide_quarterly_growth_1798043181815.jpg',
  architectureFlow: '/src/assets/images/sample_slide_architecture_flow_1798043180961.jpg',
};

export const STUDIO_SAMPLES: StudioSample[] = [
  {
    id: 'sample-slide-deck',
    title: 'Q4 Renewable Grid & Pipeline Slides',
    categoryLabel: 'Image & Slides · Dual Voiceover',
    description:
      'Two presentation slides with a quarterly growth bar chart, KPI callouts, and an architecture diagram ready for visual interpretation.',
    inputTab: 'visual',
    recommendedVoiceMode: 'dual',
    recommendedProcessingMode: 'interpret',
    deliveryPresetId: 'lecture',
    slides: [
      {
        id: 'slide-q4-growth',
        name: 'Q4 Renewable Grid Storage Growth.jpg',
        url: SAMPLE_SLIDES.quarterlyGrowth,
        mimeType: 'image/jpeg',
      },
      {
        id: 'slide-audio-pipeline',
        name: 'Multimodal Audio Pipeline.jpg',
        url: SAMPLE_SLIDES.architectureFlow,
        mimeType: 'image/jpeg',
      },
    ],
    focusPrompt: 'Explain the quarter-over-quarter trajectory on Slide 1, then walk through the four-stage architecture on Slide 2.',
  },
  {
    id: 'sample-markdown-brief',
    title: 'Product Launch Markdown Brief',
    categoryLabel: 'Markdown · Woman Voiceover',
    description:
      'Structured Markdown release notes with headings, metrics table, and bullet points that transform into natural spoken narration.',
    inputTab: 'text',
    recommendedVoiceMode: 'woman',
    recommendedProcessingMode: 'interpret',
    deliveryPresetId: 'executive',
    textContent: `# Meridian Acoustic Platform — Autumn Release

## Executive Summary
Our latest spatial audio engine reduces end-to-end synthesis latency by **38%** while preserving studio-grade 24 kHz clarity across long-form narration and multi-speaker dialogues.

## Key Benchmarks

| Capability | Previous | Autumn Release |
| --- | --- | --- |
| First-byte latency | 610 ms | 375 ms |
| Supported document inputs | Plain text | Text, Markdown, PDF, Slides |
| Speaker realism rating | 4.3 / 5.0 | 4.8 / 5.0 |

## What Teams Should Do Next
- Upload quarterly board decks as **PDF or slide images** for instant executive briefings.
- Switch to **Man & Woman Dual Voiceover** when turning technical docs into engaging onboarding walkthroughs.
- Export uncompressed **WAV masters** directly for video timelines and podcast feeds.`,
  },
  {
    id: 'sample-dual-script',
    title: 'Dual-Host Podcast Dialogue',
    categoryLabel: 'Plain Text · Man & Woman Dialogue',
    description:
      'Ready-to-speak dual voiceover script using explicit Woman and Man cues for immediate multi-speaker synthesis.',
    inputTab: 'text',
    recommendedVoiceMode: 'dual',
    recommendedProcessingMode: 'verbatim',
    deliveryPresetId: 'explainer',
    textContent: `Woman: Welcome back to Field Notes. Today we are looking at why visual slide narration is replacing static status emails across product teams.

Man: Think about how most decks get shared on a Friday afternoon. Someone drops a twenty-slide PDF into a channel, and nobody has time to parse every chart before Monday morning.

Woman: Exactly. When you pair multimodal slide interpretation with a natural two-voice walkthrough, listeners hear the actual story behind the numbers in under two minutes.

Man: Plus, hearing two distinct voices trade off on the key metrics keeps attention high without feeling like a stiff automated readout.`,
  },
  {
    id: 'sample-man-documentary',
    title: 'Deep-Sea Cable Documentary Intro',
    categoryLabel: 'Plain Text · Man Voiceover',
    description:
      'Atmospheric single-narrator prose tailored for a deep, measured male documentary voice.',
    inputTab: 'text',
    recommendedVoiceMode: 'man',
    recommendedProcessingMode: 'verbatim',
    deliveryPresetId: 'documentary',
    textContent: `Four thousand meters below the North Atlantic swell, in near-freezing darkness, hair-thin strands of glass carry ninety-eight percent of the world's intercontinental data.

Every financial settlement, every satellite weather model, and every transoceanic call travels as pulses of laser light inside cables no wider than a garden hose.

Before a single meter reaches the seabed, survey vessels spend months mapping volcanic ridges and underwater canyons—charting a quiet highway across the floor of the ocean.`,
  },
];
