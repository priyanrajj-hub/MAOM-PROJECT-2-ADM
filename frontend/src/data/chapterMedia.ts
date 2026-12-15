export interface ChapterMediaItem {
    chapter: number;
    bannerUrl: string;
    iconUrl: string;
    title: string;
    alt: string;
    credit: string;
    license: string;
    sourceUrl: string;
}

export const SITE_MEDIA = {
    hero: {
        url: '/images/hero-kurukshetra.webp',
        alt: 'Monumental bronze sculpture of Śrī Kṛṣṇa and Arjuna on their war chariot at Kurukṣetra',
        title: 'Kurukṣetra Śrī Kṛṣṇa–Arjuna Chariot',
        license: 'CC BY-SA 4.0',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Kurukshetra_Shri_Krishna_Arjun_chariot.jpg',
    },
    amritaChennai: {
        url: '/images/amrita-chennai-campus.webp',
        alt: 'Amrita Vishwa Vidyapeetham Chennai Campus courtyard featuring the Sarasvatī statue',
        title: 'Amrita Vishwa Vidyapeetham — Chennai Campus (Vengal)',
        credit: 'Amrita Vishwa Vidyapeetham',
        sourceUrl: 'https://www.amrita.edu/campus/chennai/',
    },
    amritaLogo: {
        url: '/images/amrita-logo.svg',
        alt: 'Amrita Vishwa Vidyapeetham logo',
        license: 'CC BY 4.0',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Amrita-vishwa-vidyapeetham-logo.svg',
    },
    appIcon: '/icon-192.png',
};

export const CHAPTER_MEDIA: Record<number, ChapterMediaItem> = {
    1: {
        chapter: 1,
        bannerUrl: '/images/chapters/ch01.webp',
        iconUrl: '/images/icons/ch01.webp',
        title: 'Gaṇeśa Writing the Mahābhārata as Dictated by Vyāsa',
        alt: 'Traditional painting of Maharṣi Veda Vyāsa dictating the Mahābhārata to Lord Gaṇeśa',
        credit: 'Traditional Indian painting',
        license: 'CC0',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Ganesha_write_Mahabharata.jpg',
    },
    2: {
        chapter: 2,
        bannerUrl: '/images/chapters/ch02.webp',
        iconUrl: '/images/icons/ch02.webp',
        title: 'Battle of Kurukṣetra — Angkor Wat West Gallery Relief',
        alt: '12th-century sandstone bas-relief at Angkor Wat depicting the great Kurukṣetra War of the Mahābhārata',
        credit: 'Angkor Wat West Gallery (12th c.)',
        license: 'CC BY-SA 4.0',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Angkor_Wat-West-Galerie-Kurukshetra-18-2007-gje.jpg',
    },
    3: {
        chapter: 3,
        bannerUrl: '/images/chapters/ch03.webp',
        iconUrl: '/images/icons/ch03.webp',
        title: 'Illuminated Leaf from a Sanskrit Mahābhārata Manuscript',
        alt: 'Authentic Devanāgarī Sanskrit leaf from a historic illuminated Mahābhārata manuscript',
        credit: 'Historic Sanskrit manuscript folio',
        license: 'No restrictions',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Leaf_from_Sanskrit_Mahabharata_(12906819824).jpg',
    },
    4: {
        chapter: 4,
        bannerUrl: '/images/chapters/ch04.webp',
        iconUrl: '/images/icons/ch04.webp',
        title: 'Sage in Spiritual Discourse in a Forest Grove',
        alt: 'Classical Pahari miniature painting showing a seated sage receiving divine wisdom in a serene forest',
        credit: 'Pahari School miniature',
        license: 'Public domain',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:The_Goddess_Worshiped_by_Rishi_Chyavana.jpeg',
    },
    5: {
        chapter: 5,
        bannerUrl: '/images/chapters/ch05.webp',
        iconUrl: '/images/icons/ch05.webp',
        title: 'Hoysaleśvara Temple Mahābhārata Carved Plinth, Halebidu',
        alt: '12th-century Hoysaleśvara Temple stone frieze in Halebidu depicting stories from the Mahābhārata',
        credit: 'Hoysaleśvara Temple, Halebidu (12th c.)',
        license: 'CC BY-SA 4.0',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Halebid_-_Dedicated_plinth_across_the_temple_depicting_stories_of_Mahabharata,Ramayana_and_Puranas.jpg',
    },
    6: {
        chapter: 6,
        bannerUrl: '/images/chapters/ch06.webp',
        iconUrl: '/images/icons/ch06.webp',
        title: 'Viśvarūpa — The Cosmic Form of Śrī Kṛṣṇa',
        alt: 'Brooklyn Museum classical Indian painting depicting Śrī Kṛṣṇa revealing the cosmic Viśvarūpa form to Arjuna',
        credit: 'Brooklyn Museum collection',
        license: 'Public domain',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Brooklyn_Museum_-_Vishvarupa_The_Cosmic_Form_of_Krishna.jpg',
    },
    7: {
        chapter: 7,
        bannerUrl: '/images/chapters/ch07.webp',
        iconUrl: '/images/icons/ch07.webp',
        title: "Bhīṣma's Resolve (Bhīṣma Pratijñā)",
        alt: 'Raja Ravi Varma painting of Bhīṣma raising his hand to take his lifelong vow (Pratijñā)',
        credit: 'Raja Ravi Varma',
        license: 'Public domain',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Bhishma%27s_Resolve_-_Raja_Ravi_Varma.jpg',
    },
    8: {
        chapter: 8,
        bannerUrl: '/images/chapters/ch08.webp',
        iconUrl: '/images/icons/ch08.webp',
        title: 'Arjuna and His Charioteer Kṛṣṇa Confront Karṇa',
        alt: '18th–19th century Indian painting of Karṇa facing Arjuna and Śrī Kṛṣṇa in battle at Kurukṣetra',
        credit: 'Classical Indian battle painting',
        license: 'Public domain',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Arjuna_and_His_Charioteer_Krishna_Confront_Karna.jpg',
    },
    9: {
        chapter: 9,
        bannerUrl: '/images/chapters/ch09.webp',
        iconUrl: '/images/icons/ch09.webp',
        title: 'King Yudhiṣṭhira Performs the Rājasūya Sacrifice',
        alt: 'Kangra workshop painting depicting King Yudhiṣṭhira presiding over the royal Rājasūya assembly',
        credit: 'Kangra Workshop',
        license: 'Public domain',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:King_Yudhisthira_Performs_the_Rajasuya_Sacrifice.png',
    },
    10: {
        chapter: 10,
        bannerUrl: '/images/chapters/ch10.webp',
        iconUrl: '/images/icons/ch10.webp',
        title: 'The Fateful Game of Dice in the Kaurava Assembly',
        alt: '1895 chromolithograph depicting Draupadī presented in the court during the Mahābhārata dice game',
        credit: '19th-century chromolithograph (c. 1895)',
        license: 'Public domain',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Draupadi_s_presented_to_a_pachisi_game.jpg',
    },
    11: {
        chapter: 11,
        bannerUrl: '/images/chapters/ch11.webp',
        iconUrl: '/images/icons/ch11.webp',
        title: 'Śakuntalā Lost in Thoughts (1901)',
        alt: 'Raja Ravi Varma oil painting of Śakuntalā seated thoughtfully in a woodland clearing',
        credit: 'Raja Ravi Varma (1901)',
        license: 'Public domain',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Raja_Ravi_Varma,_Shakuntala_lost_in_thoughts_(1901).jpg',
    },
    12: {
        chapter: 12,
        bannerUrl: '/images/chapters/ch12.webp',
        iconUrl: '/images/icons/ch12.webp',
        title: 'Śrī Kṛṣṇa as Peace Envoy in Hastināpura',
        alt: 'Raja Ravi Varma painting of Śrī Kṛṣṇa serving as peace envoy in Duryodhana’s royal court',
        credit: 'Raja Ravi Varma',
        license: 'Public domain',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Sri_Krishna_as_Envoy.jpg',
    },
    13: {
        chapter: 13,
        bannerUrl: '/images/chapters/ch13.webp',
        iconUrl: '/images/icons/ch13.webp',
        title: "The Pāṇḍavas in King Drupada's Court (Pāñcāla)",
        alt: 'Kangra School folio from a Mahābhārata series at LACMA showing King Drupada’s court and the Pāṇḍavas',
        credit: 'LACMA (Kangra School folio)',
        license: 'Public domain',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:The_Pandavas_in_King_Drupad%27s_Court,_Folio_from_a_Mahabharata_((War_of_the)_Great_Bharatas)_LACMA_AC1999.127.37.jpg',
    },
    14: {
        chapter: 14,
        bannerUrl: '/images/chapters/ch14.webp',
        iconUrl: '/images/icons/ch14.webp',
        title: 'Yudhiṣṭhira and the Dog Ascending to Heaven',
        alt: 'Classical painting of Yudhiṣṭhira standing with the loyal dog before Indra’s celestial chariot in the Himālayas',
        credit: 'Historical Mahābhārata illustration',
        license: 'Public domain',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Yudhishthira_and_dog_ascending_to_heaven.jpg',
    },
    15: {
        chapter: 15,
        bannerUrl: '/images/chapters/ch15.webp',
        iconUrl: '/images/icons/ch15.webp',
        title: 'Gītopadeśa — Śrī Kṛṣṇa Instructing Arjuna at Kurukṣetra',
        alt: 'Classic painting of Śrī Kṛṣṇa guiding Arjuna on their golden chariot at dusk during the Bhagavad Gītā discourse',
        credit: 'Traditional Indian painting',
        license: 'CC BY 2.0',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Bhagvad_Gita.jpg',
    },
};

export function getChapterMedia(chapter: number): ChapterMediaItem {
    return CHAPTER_MEDIA[chapter] || CHAPTER_MEDIA[1];
}
