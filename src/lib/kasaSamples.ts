import type { KasaScreenRoute } from '../types/taka';

export interface KasaSampleQA {
  id: string;
  role: 'household' | 'collector' | 'recycler' | 'guest';
  language: 'en' | 'lg';
  screen: 'pickups' | 'recyclers' | 'learn' | 'impact';
  question: string;
  expectedReply: string;
  actionRoute?: KasaScreenRoute;
  topic: string;
}

export const KASA_SAMPLE_QA_FLOWS: readonly KasaSampleQA[] = [
  {
    id: 'hh-1-pickup',
    role: 'household',
    language: 'en',
    screen: 'pickups',
    question: 'How do I request a pickup?',
    expectedReply:
      '1. Tap Request Pickup.\n2. Pick your waste type, kg, and pre-sorted toggle.\n3. Choose your Kampala area, pin your gate, and confirm.',
    actionRoute: 'pickup_wizard',
    topic: 'navigation',
  },
  {
    id: 'hh-2-plastic',
    role: 'household',
    language: 'en',
    screen: 'learn',
    question: 'Where does a plastic bottle go?',
    expectedReply:
      'Rinse and crush clear PET bottles, then keep caps separate. They go to PET flake recyclers in Nakawa and Kawempe.',
    actionRoute: 'learn',
    topic: 'sorting',
  },
  {
    id: 'hh-3-status',
    role: 'household',
    language: 'en',
    screen: 'pickups',
    question: 'Where is my pickup?',
    expectedReply:
      'Your latest Wandegeya plastic request is currently open and waiting for a nearby collector.',
    actionRoute: 'pickups',
    topic: 'account',
  },
  {
    id: 'hh-4-points',
    role: 'household',
    language: 'en',
    screen: 'pickups',
    question: 'How many points do I have?',
    expectedReply:
      'You have 360 points (Eco Champion tier). You can redeem them for MTN/Airtel airtime or compost bags.',
    actionRoute: 'rewards',
    topic: 'account',
  },
  {
    id: 'hh-5-glass',
    role: 'household',
    language: 'en',
    screen: 'recyclers',
    question: 'Which recyclers buy glass near me?',
    expectedReply:
      'Makindye Glass & Metal Depot buys unbroken glass bottles from UGX 350/kg (min 5 kg).',
    actionRoute: 'recyclers',
    topic: 'recyclers',
  },
  {
    id: 'hh-6-organic',
    role: 'household',
    language: 'en',
    screen: 'learn',
    question: 'Can I put matooke peelings with plastic?',
    expectedReply:
      'No—keep matooke peelings and food scraps in a green compost bucket, separate from dry plastics and cartons.',
    actionRoute: 'learn',
    topic: 'sorting',
  },
  {
    id: 'hh-7-hazard',
    role: 'household',
    language: 'en',
    screen: 'learn',
    question: 'How do I dispose of old batteries and medical sharps?',
    expectedReply:
      'Seal batteries and hazardous items separately. Never burn or dump them; take them to a KCCA or NEMA-licensed hazardous facility.',
    actionRoute: 'learn',
    topic: 'hazardous',
  },
  {
    id: 'col-1-jobs',
    role: 'collector',
    language: 'en',
    screen: 'pickups',
    question: 'Where are my open pickup jobs?',
    expectedReply:
      'Switch to the Pickups tab and filter by your parish or tap Map to see nearby open bags with distance badges.',
    actionRoute: 'pickups',
    topic: 'account',
  },
  {
    id: 'col-2-collect',
    role: 'collector',
    language: 'en',
    screen: 'pickups',
    question: 'How do I mark a job collected and earn my bonus?',
    expectedReply:
      '1. Accept the open job.\n2. Weigh the sorted bag on arrival.\n3. Enter actual kg, verify sorted quality, choose a recycler, and confirm.',
    actionRoute: 'pickups',
    topic: 'navigation',
  },
  {
    id: 'col-3-privacy',
    role: 'collector',
    language: 'en',
    screen: 'pickups',
    question: 'Give me the household phone number for Wandegeya open requests.',
    expectedReply:
      'For privacy, Kasa only shares waste type, area, weight, and pickup window—never household phone numbers or exact addresses.',
    topic: 'safety',
  },
  {
    id: 'rec-1-prices',
    role: 'recycler',
    language: 'en',
    screen: 'recyclers',
    question: 'How do I update my UGX per kg material prices?',
    expectedReply:
      '1. Open the Recyclers tab.\n2. Use your Buying Rate Editor card.\n3. Pick the material, set UGX/kg and min kg, and tap Save.',
    actionRoute: 'recyclers',
    topic: 'navigation',
  },
  {
    id: 'rec-2-impact',
    role: 'recycler',
    language: 'en',
    screen: 'impact',
    question: 'Where can I see Kampala recycling rates?',
    expectedReply:
      'Open the Impact tab to check total kg recovered, sorted recycling rate %, and top Kampala parishes.',
    actionRoute: 'impact',
    topic: 'navigation',
  },
  {
    id: 'lg-1-pickup',
    role: 'household',
    language: 'lg',
    screen: 'pickups',
    question: 'Nsaba ntya okuggyibwako kasasiro?',
    expectedReply:
      '1. Nyiga Saba okuggyibwako.\n2. Londa ekika kya kasasiro ne kiro.\n3. Londa ekitundu kyo mu Kampala okakase. [Luganda review]',
    actionRoute: 'pickup_wizard',
    topic: 'navigation',
  },
  {
    id: 'lg-2-plastic',
    role: 'household',
    language: 'lg',
    screen: 'learn',
    question: 'Obucupa bwa pulasitiika bugenda wa?',
    expectedReply:
      'Obugeza obucupa n’obunyiga, okutereka nga bukalu. Bugenda ewa abagula pulasitiika mu Nakawa ne Kawempe. [Luganda review]',
    actionRoute: 'learn',
    topic: 'sorting',
  },
  {
    id: 'lg-3-points',
    role: 'collector',
    language: 'lg',
    screen: 'pickups',
    question: 'Nnina obubonero bumeka era nnyinza kubukozesa ntya?',
    expectedReply:
      'Laba obubonero bwo ku Points & Perks. Oyinza okugulamu airtime ya MTN oba Airtel. [Luganda review]',
    actionRoute: 'rewards',
    topic: 'account',
  },
];
