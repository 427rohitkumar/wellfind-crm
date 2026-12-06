/** Choices and helpers of the article parts of a study note. */
export const QUESTION_TYPES = [['mcq', 'Multiple choice'], ['short', 'Short answer'], ['long', 'Long answer']]
export const MAX_QUESTIONS = 60

export const blankQuestion = (type = 'mcq') => ({ type, text: '', options: type === 'mcq' ? ['', '', '', ''] : [], answer: '', hint: '' })

/** One point on each line. */
export const toLines = (text) => String(text || '').split('\n').map((l) => l.trim()).filter(Boolean)
