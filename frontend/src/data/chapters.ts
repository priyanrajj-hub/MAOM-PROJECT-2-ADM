export interface ChapterMeta {
  chapter: number;
  isMock: boolean;
  important?: boolean;
  theme: string;
  domain: string;
  bookPageRange: string;
  estimatedReadMinutes: number;
  questionCount: number;
  sectionCount: number;
  flashcardCount: number;
  abstract: string;
}

const chaptersData: { chapters: ChapterMeta[] } = {
  chapters: [
  {
    "chapter": 1,
    "isMock": false,
    "important": true,
    "theme": "A Preamble to the Grand Itihāsa",
    "domain": "Dharma & Itihāsa",
    "bookPageRange": "pp. 3–15",
    "estimatedReadMinutes": 20,
    "questionCount": 70,
    "sectionCount": 7,
    "flashcardCount": 10,
    "abstract": "This chapter introduces the Mahābhārata as the supreme Itihāsa, a 'fifth Veda' that serves as an encyclopedia of knowledge and a guide to the four puruṣārthas. It establishes the text's unparalleled scale, its philosophical depth, and its role as a mirror for both historical events and internal human conflicts."
  },
  {
    "chapter": 2,
    "isMock": false,
    "important": true,
    "theme": "Mahābhārata: A Brief Summary",
    "domain": "Narrative & Karma",
    "bookPageRange": "pp. 19–32",
    "estimatedReadMinutes": 20,
    "questionCount": 70,
    "sectionCount": 6,
    "flashcardCount": 10,
    "abstract": "This chapter provides a comprehensive overview of the Mahābhārata, tracing the lineage of the Kuru dynasty and the unfolding of the great war. It highlights the central role of Dharma and the inevitable consequences of karma that drive the narrative from the birth of the Pāṇḍavas to the final departure of the heroes."
  },
  {
    "chapter": 3,
    "isMock": false,
    "important": false,
    "theme": "Mahābhārata: What's and What Nots",
    "domain": "Dharma & Ethics",
    "bookPageRange": "pp. 35–39",
    "estimatedReadMinutes": 15,
    "questionCount": 50,
    "sectionCount": 5,
    "flashcardCount": 10,
    "abstract": "This chapter defines the Mahābhārata as an Itihāsa that serves as the fifth Veda, translating abstract Vedic truths into practical life technology. It explores the nature of truth, the hierarchy of Vedic statements, and the essence of Dharma as Niṣkāma Karma."
  },
  {
    "chapter": 4,
    "isMock": false,
    "important": true,
    "theme": "Dharmic Insights of a Butcher",
    "domain": "Karma & Duty",
    "bookPageRange": "pp. 43–49",
    "estimatedReadMinutes": 15,
    "questionCount": 70,
    "sectionCount": 6,
    "flashcardCount": 10,
    "abstract": "This chapter explores the Vyādha Gītā, a profound philosophical discourse within the Mahābhārata that redefines spirituality as the performance of one's duty with detachment. It contrasts the ego-driven austerities of a young ascetic with the enlightened Karma Yoga practiced by a housewife and a butcher."
  },
  {
    "chapter": 5,
    "isMock": false,
    "important": false,
    "theme": "The Unbroken Legacy",
    "domain": "Culture & Continuity",
    "bookPageRange": "pp. 51–66",
    "estimatedReadMinutes": 20,
    "questionCount": 50,
    "sectionCount": 6,
    "flashcardCount": 10,
    "abstract": "This chapter explores the profound and enduring impact of the Mahābhārata on Indian culture, literature, and daily life. It demonstrates how the epic serves as a 'Kalpavṛkṣa' or wish-fulfilling tree, continuously inspiring regional retellings, performing arts, festivals, and architectural expressions across the subcontinent."
  },
  {
    "chapter": 6,
    "isMock": false,
    "important": false,
    "theme": "A Timeless Itihāsa for Timely Needs",
    "domain": "Modern Relevance",
    "bookPageRange": "pp. 69–80",
    "estimatedReadMinutes": 15,
    "questionCount": 50,
    "sectionCount": 6,
    "flashcardCount": 10,
    "abstract": "This chapter argues that the Mahābhārata is an organic Itihāsa with a spiritual nucleus that must be studied by diving deep into its core values rather than applying superficial, westernized academic frameworks. It demonstrates how the text provides timeless solutions to modern problems like social exploitation, gender roles, and the management of diversity."
  },
  {
    "chapter": 7,
    "isMock": false,
    "important": true,
    "theme": "Pratijñā",
    "domain": "Dharma & Ethics",
    "bookPageRange": "pp. 83–94",
    "estimatedReadMinutes": 20,
    "questionCount": 70,
    "sectionCount": 6,
    "flashcardCount": 10,
    "abstract": "This chapter explores the ethical complexity of vows (Pratijñā) in the Mahābhārata, contrasting emotional, impulsive pledges with those aligned with Dharma. It posits that true wisdom lies in the ability to prioritize Dharma over rigid adherence to a vow when the latter blinds one to the truth or leads to adharma."
  },
  {
    "chapter": 8,
    "isMock": false,
    "important": true,
    "theme": "Karṇa: The Maestro Who Went Wide of the Mark",
    "domain": "Leadership & Character",
    "bookPageRange": "pp. 97–106",
    "estimatedReadMinutes": 20,
    "questionCount": 70,
    "sectionCount": 5,
    "flashcardCount": 10,
    "abstract": "This chapter deconstructs the popular, often romanticized, narrative of Karṇa as a tragic hero. It argues that his downfall was not a result of fate, but a direct consequence of his own choices, envy, and persistent adherence to adharma."
  },
  {
    "chapter": 9,
    "isMock": false,
    "important": true,
    "theme": "Kingship and Polity Acumen",
    "domain": "Statecraft & Polity",
    "bookPageRange": "pp. 109–120",
    "estimatedReadMinutes": 20,
    "questionCount": 70,
    "sectionCount": 6,
    "flashcardCount": 10,
    "abstract": "This chapter explores the timeless principles of governance and statecraft found in the Mahābhārata, arguing that its insights into Dharma, administration, and economic management remain essential for modern nation-building. It emphasizes that a leader's conduct shapes the age and that governance, when performed without attachment, can serve as a path to salvation."
  },
  {
    "chapter": 10,
    "isMock": false,
    "important": false,
    "theme": "Mahābhārata in Adages",
    "domain": "Applied Wisdom",
    "bookPageRange": "pp. 123–134",
    "estimatedReadMinutes": 15,
    "questionCount": 50,
    "sectionCount": 6,
    "flashcardCount": 10,
    "abstract": "This chapter explores how the Mahābhārata has permeated Indian linguistic and social life through enduring adages and Nyāyas. It examines the philosophical depth of these expressions, illustrating how ancient wisdom continues to shape modern ethical and strategic decision-making."
  },
  {
    "chapter": 11,
    "isMock": false,
    "important": false,
    "theme": "Popular Regional Tales",
    "domain": "Living Traditions",
    "bookPageRange": "pp. 137–147",
    "estimatedReadMinutes": 20,
    "questionCount": 50,
    "sectionCount": 6,
    "flashcardCount": 10,
    "abstract": "This chapter explores how the Mahābhārata functions as a living tradition, manifesting in diverse regional tales, oral histories, and rituals that exist outside or alongside the original Vyāsa Mahābhārata. It highlights four specific narratives—Aravan, Śakuntalā, the Malanada Duryodhana temple, and Barbarīka—to demonstrate the cultural depth and creative evolution of the epic across India."
  },
  {
    "chapter": 12,
    "isMock": false,
    "important": true,
    "theme": "Strategical Silhouette of an Extraordinary Peace Mission",
    "domain": "Strategy & Diplomacy",
    "bookPageRange": "pp. 151–162",
    "estimatedReadMinutes": 20,
    "questionCount": 70,
    "sectionCount": 6,
    "flashcardCount": 10,
    "abstract": "This chapter analyzes the Udyoga Parva, focusing on the strategic peace mission of Śrī Kṛṣṇa to Hastināpura. It highlights the necessity of exhausting all diplomatic efforts before resorting to war and explores the political precautions taken by leaders during high-stakes negotiations."
  },
  {
    "chapter": 13,
    "isMock": false,
    "important": false,
    "theme": "Yājñasenī: A Woman from Fire",
    "domain": "Justice & Agency",
    "bookPageRange": "pp. 166–172",
    "estimatedReadMinutes": 15,
    "questionCount": 50,
    "sectionCount": 6,
    "flashcardCount": 10,
    "abstract": "This chapter explores the life of Draupadī as a model of managerial excellence, unwavering courage in crisis, and profound devotion. It reframes her polyandrous marriage as a divine destiny while highlighting her role as a beacon of strength and wisdom for both men and women."
  },
  {
    "chapter": 14,
    "isMock": false,
    "important": false,
    "theme": "Death and Deathlessness",
    "domain": "Philosophy & Mind",
    "bookPageRange": "pp. 175–184",
    "estimatedReadMinutes": 15,
    "questionCount": 50,
    "sectionCount": 6,
    "flashcardCount": 10,
    "abstract": "This chapter explores the philosophical journey from death to deathlessness, contrasting the ego-driven 'I and mine' mindset with the path of selflessness. Through the Mahāprasthānika Parva and various anecdotes, it illustrates how attachment and pride lead to spiritual death, while compassion and dharma lead to immortality."
  },
  {
    "chapter": 15,
    "isMock": false,
    "important": true,
    "theme": "The Goal of Life",
    "domain": "Mokṣa & Purpose",
    "bookPageRange": "pp. 187–193",
    "estimatedReadMinutes": 15,
    "questionCount": 70,
    "sectionCount": 6,
    "flashcardCount": 10,
    "abstract": "This chapter clarifies that Sanātana Dharma is not opposed to wealth or success, provided they are pursued through the correct sequence of life goals. It emphasizes that true success is achieved by aligning one's desires and actions with Dharma, ultimately leading to inner peace and independence."
  }
]
};

export default chaptersData;
