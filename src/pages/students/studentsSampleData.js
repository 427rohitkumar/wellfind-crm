/**
 * Wellfind Academic — Active Students Sample Data
 * Structured sample records for post-enquiry converted student management.
 */

export const STUDENT_STATUS_CONFIG = {
  awaiting_allocation: {
    label: 'Awaiting Allocation',
    variant: 'warning',
    description: 'Verified (test done or skipped). Waiting for a teacher to be allocated',
  },
  allocated: {
    label: 'Allocated',
    variant: 'success',
    description: 'A teacher has been allocated',
  },
  active: {
    label: 'Active',
    variant: 'success',
    description: 'Currently attending active tutoring sessions',
  },
  enrolled: {
    label: 'Enrolled',
    variant: 'info',
    description: 'Enrolment completed, scheduled to begin',
  },
  in_progress: {
    label: 'In Progress',
    variant: 'primary',
    description: 'Onboarding and tutor assignment in progress',
  },
  paused: {
    label: 'Paused',
    variant: 'warning',
    description: 'Temporarily on hold for school exams or travel',
  },
  completed: {
    label: 'Completed',
    variant: 'neutral',
    description: 'Curriculum or academic term completed',
  },
}

export const CLASS_OPTIONS = [
  'Class 7',
  'Class 8',
  'Class 9 (CBSE)',
  'Class 10 (ICSE)',
  'Class 10 (CBSE)',
  'Class 10 (State Board)',
  'Class 11 (Science)',
  'Class 11 (Commerce)',
  'Class 12 (Science)',
  'Class 12 (Commerce)',
  'Class 12 (NEET Prep)',
  'Class 12 (JEE Prep)',
]

export const SUBJECT_OPTIONS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Economics',
  'Computer Science',
  'English Literature',
  'Accountancy',
  'Business Studies',
  'Social Science',
]

export const LOCALITY_OPTIONS = [
  'Buddha Colony',
  'Salt Lake, Sector 2',
  'New Town, Action Area 1',
  'Ballygunge',
  'Park Street',
  'Behala',
  'Jadavpur',
  'Gariahat',
  'Howrah',
  'Shyambazar',
  'Tollygunge',
  'Alipore',
  'Dum Dum',
]

export const initialStudentsData = []
