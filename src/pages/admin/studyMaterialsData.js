/**
 * Shared metadata and initial catalog for Academic Content Manager (Study Materials).
 */

export const BOARD_OPTIONS = [
  { key: 'CBSE', label: 'CBSE', badge: 'info', desc: 'NCERT-aligned chapter notes, worksheets & revision guides' },
  { key: 'ICSE', label: 'ICSE', badge: 'primary', desc: 'Detailed ICSE syllabus notes & structured practice sets' },
  { key: 'Bihar Board', label: 'Bihar Board (BSEB)', badge: 'warning', desc: 'Bilingual Hindi/English board-focused study materials' },
  { key: 'Wellfind Kids', label: 'Wellfind Kids', badge: 'success', desc: 'Nursery, LKG & UKG phonics, activity sheets & basics' },
]

export const CLASS_OPTIONS = [
  'Nursery',
  'LKG',
  'UKG',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
]

export const CONTENT_TYPES = ['Chapter Notes', 'Worksheet', 'Formula Sheet', 'Revision Guide', 'Activity Pack']

export const INITIAL_STUDY_MATERIALS = [
  {
    id: 'SM-101',
    title: 'Real Numbers — Complete Chapter Notes & Examples',
    board: 'CBSE',
    studentClass: 'Class 10',
    subject: 'Mathematics',
    contentType: 'Chapter Notes',
    status: 'published',
    updatedAt: '2026-12-04',
  },
  {
    id: 'SM-102',
    title: 'Chemical Reactions & Equations — Quick Revision Sheet',
    board: 'CBSE',
    studentClass: 'Class 10',
    subject: 'Science',
    contentType: 'Revision Guide',
    status: 'published',
    updatedAt: '2026-12-03',
  },
  {
    id: 'SM-103',
    title: 'Fractions & Decimals — Practice Worksheet Set A',
    board: 'ICSE',
    studentClass: 'Class 6',
    subject: 'Mathematics',
    contentType: 'Worksheet',
    status: 'published',
    updatedAt: '2026-12-02',
  },
  {
    id: 'SM-104',
    title: 'Light, Reflection & Refraction — Formula & Ray Diagrams',
    board: 'ICSE',
    studentClass: 'Class 8',
    subject: 'Physics',
    contentType: 'Formula Sheet',
    status: 'draft',
    updatedAt: '2026-12-04',
  },
  {
    id: 'SM-105',
    title: 'Trigonometry Basics — Hindi & English Medium Notes',
    board: 'Bihar Board',
    studentClass: 'Class 10',
    subject: 'Mathematics',
    contentType: 'Chapter Notes',
    status: 'published',
    updatedAt: '2026-12-01',
  },
  {
    id: 'SM-106',
    title: 'English Grammar — Tenses & Sentence Building',
    board: 'Bihar Board',
    studentClass: 'Class 7',
    subject: 'English',
    contentType: 'Worksheet',
    status: 'draft',
    updatedAt: '2026-12-03',
  },
  {
    id: 'SM-107',
    title: 'Phonics A–Z Sound & Tracing Workbook',
    board: 'Wellfind Kids',
    studentClass: 'LKG',
    subject: 'All-round learning',
    contentType: 'Activity Pack',
    status: 'published',
    updatedAt: '2026-12-04',
  },
  {
    id: 'SM-108',
    title: 'Numbers 1–50 Counting & Matching Sheets',
    board: 'Wellfind Kids',
    studentClass: 'Nursery',
    subject: 'All-round learning',
    contentType: 'Activity Pack',
    status: 'published',
    updatedAt: '2026-12-02',
  },
]
