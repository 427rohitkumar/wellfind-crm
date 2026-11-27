import { INITIAL_COURSES, INITIAL_CATEGORIES } from './coursesSampleData'

const COURSES_STORAGE_KEY = 'wellfind_admin_courses_v2'
const CATEGORIES_STORAGE_KEY = 'wellfind_admin_categories_v2'

export function getCourses() {
  try {
    const saved = localStorage.getItem(COURSES_STORAGE_KEY)
    if (saved) {
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Ensure default introVideoUrl and thumbnails are merged if missing
        return parsed.map((course) => {
          const initial = INITIAL_COURSES.find((c) => c.id === course.id)
          return {
            ...course,
            thumbnail: course.thumbnail || initial?.thumbnail || '',
            introVideoUrl: course.introVideoUrl || initial?.introVideoUrl || '',
            introVideoSource: course.introVideoSource || initial?.introVideoSource || (course.introVideoUrl?.includes('youtu') ? 'youtube' : ''),
            introVideoDuration: course.introVideoDuration || initial?.introVideoDuration || '',
          }
        })
      }
    }
  } catch (err) {
    console.error('Failed to load courses from localStorage:', err)
  }
  return INITIAL_COURSES
}

export function saveCourse(newCourse) {
  const current = getCourses()
  const existingIdx = current.findIndex((c) => c.id === newCourse.id)
  let updated
  if (existingIdx >= 0) {
    updated = [...current]
    updated[existingIdx] = newCourse
  } else {
    updated = [newCourse, ...current]
  }
  try {
    localStorage.setItem(COURSES_STORAGE_KEY, JSON.stringify(updated))
  } catch (err) {
    console.error('Failed to save courses to localStorage:', err)
  }
  return updated
}

export function deleteCourse(courseId) {
  const current = getCourses()
  const updated = current.filter((c) => c.id !== courseId)
  try {
    localStorage.setItem(COURSES_STORAGE_KEY, JSON.stringify(updated))
  } catch (err) {
    console.error('Failed to delete course from localStorage:', err)
  }
  return updated
}

export function getCategories() {
  try {
    const saved = localStorage.getItem(CATEGORIES_STORAGE_KEY)
    if (saved) return JSON.parse(saved)
  } catch (err) {
    console.error('Failed to load categories from localStorage:', err)
  }
  return INITIAL_CATEGORIES
}

export function saveCategory(newCat) {
  const current = getCategories()
  const updated = [...current, newCat]
  try {
    localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(updated))
  } catch (err) {
    console.error('Failed to save category to localStorage:', err)
  }
  return updated
}
